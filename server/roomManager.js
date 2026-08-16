const crypto = require('crypto');
const {
  ROOM_PAYLOAD_BUDGET,
  INLINE_TEXT_LIMIT,
  MAX_HISTORY_ITEMS
} = require('./constants');

// A peer keeps its slot for this long after an unexpected socket drop, so a
// reconnect (sleep, wifi blip, refresh) can reclaim it instead of ending the room.
const GRACE_MS = Number(process.env.PEER_GRACE_MS) || 60 * 1000;

// Caps on what a peer can accumulate while the other side is away.
const QUEUE_MAX_ITEMS = 5;
const QUEUE_MAX_BYTES = 25 * 1024 * 1024;

const ADJECTIVES = [
  'wolf', 'fox', 'bear', 'lynx', 'hawk', 'otter', 'puma', 'eagle',
  'tiger', 'panda', 'koala', 'moose', 'crow', 'shark', 'whale', 'falcon',
  'orca', 'finch', 'crane', 'sable'
];

const NOUNS = [
  'river', 'storm', 'forest', 'cliff', 'flame', 'cloud', 'echo', 'ridge',
  'comet', 'pulse', 'wave', 'spark', 'glade', 'frost', 'ember', 'aurora',
  'meadow', 'haze', 'drift', 'shore'
];

function generateRoomCode() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(Math.random() * 90) + 10; // 10-99
  return `${adj}-${noun}-${num}`;
}

function createRoom(rooms, roomCode) {
  const code = roomCode || generateRoomCode();
  const room = {
    roomCode: code,
    peers: {}, // keyed by label ('A' | 'B') — socket ids change across reconnects
    history: [],
    transfers: new Map(), // in-flight chunked uploads, keyed by transfer id
    payloadBytes: 0,
    createdAt: Date.now()
  };
  rooms.set(code, room);
  return room;
}

/** Bytes this item costs the room budget: inline text, or retained file chunks. */
function payloadSize(item) {
  if (typeof item.payload === 'string') return item.payload.length;
  if (Array.isArray(item.chunks)) {
    return item.chunks.reduce((n, c) => n + (c ? c.length : 0), 0);
  }
  return 0;
}

function hasRetainedPayload(item) {
  if (item.payload != null) return true;
  return Array.isArray(item.chunks) && item.chunks.length > 0;
}

/** History as sent to clients: heavy payloads are stripped and fetched on demand. */
function publicItem(item) {
  const { payload, chunks, ...rest } = item;
  const inlineText =
    item.type === 'text' &&
    typeof payload === 'string' &&
    payload.length <= INLINE_TEXT_LIMIT;
  return {
    ...rest,
    payload: inlineText ? payload : null,
    hasPayload: hasRetainedPayload(item)
  };
}

function publicHistory(room) {
  return room.history.map(publicItem);
}

function publicPeers(room) {
  return Object.values(room.peers).map((p) => ({
    label: p.label,
    status: p.status,
    joinedAt: p.joinedAt
  }));
}

function getSlotBySocketId(room, socketId) {
  return Object.values(room.peers).find((p) => p.socketId === socketId) || null;
}

function getRoomBySocketId(rooms, socketId) {
  for (const room of rooms.values()) {
    if (getSlotBySocketId(room, socketId)) return room;
  }
  return null;
}

function getOtherSlot(room, label) {
  return Object.values(room.peers).find((p) => p.label !== label) || null;
}

function findHistoryItem(room, itemId) {
  return room.history.find((i) => i.id === itemId) || null;
}

/** Drop an item's retained bytes, keeping its metadata in history. */
function releasePayload(room, item) {
  const size = payloadSize(item);
  if (size > 0) room.payloadBytes = Math.max(0, room.payloadBytes - size);
  item.payload = null;
  item.chunks = null;
}

/**
 * Record a new payload against the room budget, evicting the oldest payloads
 * until we are back under it. Evicted items keep their metadata.
 */
function trackPayload(io, room, item) {
  room.payloadBytes += payloadSize(item);
  const expired = [];

  for (const old of room.history) {
    if (room.payloadBytes <= ROOM_PAYLOAD_BUDGET) break;
    if (old.id === item.id || !hasRetainedPayload(old)) continue;
    releasePayload(room, old);
    old.payloadExpired = true;
    expired.push(old.id);
  }

  if (expired.length > 0) {
    io.to(room.roomCode).emit('share:expired', { ids: expired });
  }
}

/** Append to history, trimming the oldest entries so the log can't grow forever. */
function addHistoryItem(room, item) {
  room.history.push(item);
  while (room.history.length > MAX_HISTORY_ITEMS) {
    const dropped = room.history.shift();
    releasePayload(room, dropped);
  }
  return item;
}

/**
 * Kill in-flight uploads that can no longer complete. A transfer whose sender
 * vanished is dead either way; one whose receiver vanished can survive only if
 * we're retaining it anyway, in which case it gets queued for their return.
 */
function failTransfers(io, room, label, { permanent = false } = {}) {
  const ids = [];

  for (const [id, transfer] of room.transfers) {
    const isSender = transfer.senderLabel === label;
    const isReceiver = transfer.receiverLabel === label;
    if (!isSender && !isReceiver) continue;
    if (!permanent && isReceiver && !isSender && transfer.retain) continue;

    room.transfers.delete(id);
    transfer.item.status = 'failed';
    releasePayload(room, transfer.item);
    ids.push(id);
  }

  if (ids.length > 0) {
    io.to(room.roomCode).emit('share:status', { ids, status: 'failed' });
  }
}

function failQueue(io, room, slot) {
  if (slot.queue.length === 0) return;
  const ids = slot.queue.map((i) => i.id);
  slot.queue.length = 0;
  for (const item of room.history) {
    if (item.status === 'queued' && ids.includes(item.id)) {
      item.status = 'failed';
    }
  }
  io.to(room.roomCode).emit('share:status', { ids, status: 'failed' });
}

/** Remove a peer for good and drop the room once nobody holds a slot. */
function detachSlot(io, room, slot, rooms, reason) {
  if (slot.graceTimer) {
    clearTimeout(slot.graceTimer);
    slot.graceTimer = null;
  }
  delete room.peers[slot.label];
  failTransfers(io, room, slot.label, { permanent: true });
  failQueue(io, room, slot);

  io.to(room.roomCode).emit('room:peer_left', { label: slot.label, reason });

  if (Object.keys(room.peers).length === 0) {
    rooms.delete(room.roomCode);
  }
}

function joinRoom(io, socket, roomCode, rooms) {
  const room = rooms.get(roomCode);

  if (!room) {
    socket.emit('room:error', {
      message: `Room "${roomCode}" not found.`,
      code: 'ROOM_NOT_FOUND'
    });
    return null;
  }

  if (Object.keys(room.peers).length >= 2) {
    const reconnecting = Object.values(room.peers).some(
      (p) => p.status === 'disconnected'
    );
    socket.emit('room:error', {
      message: reconnecting
        ? 'Room is full — the other device is reconnecting.'
        : 'Room is full (max 2 peers).',
      code: 'ROOM_FULL'
    });
    return null;
  }

  const label = room.peers.A ? 'B' : 'A';
  const slot = {
    label,
    token: crypto.randomUUID(),
    socketId: socket.id,
    status: 'online',
    joinedAt: Date.now(),
    disconnectedAt: null,
    graceTimer: null,
    queue: []
  };
  room.peers[label] = slot;
  socket.join(room.roomCode);

  socket.emit('room:joined', {
    roomCode: room.roomCode,
    label,
    token: slot.token,
    peers: publicPeers(room),
    resumed: false
  });
  socket.emit('session:history', { history: publicHistory(room) });
  socket.to(room.roomCode).emit('room:peer_joined', { label });

  return room;
}

/**
 * Reclaim an existing slot with the token handed out at join time. This is what
 * turns a dropped connection (or a page refresh) into a resumed session.
 */
function rejoinRoom(io, socket, { roomCode, token } = {}, rooms) {
  const expired = () => {
    socket.emit('room:error', {
      message: 'That session has expired.',
      code: 'SESSION_EXPIRED'
    });
    return null;
  };

  if (!roomCode || !token) return expired();
  const room = rooms.get(roomCode);
  if (!room) return expired();

  const slot = Object.values(room.peers).find((p) => p.token === token);
  if (!slot) return expired();

  // Newest socket wins, so a stale tab waking up can't hold the slot hostage.
  const staleId =
    slot.socketId && slot.socketId !== socket.id ? slot.socketId : null;

  if (slot.graceTimer) {
    clearTimeout(slot.graceTimer);
    slot.graceTimer = null;
  }
  slot.socketId = socket.id;
  slot.status = 'online';
  slot.disconnectedAt = null;
  socket.join(room.roomCode);

  if (staleId) {
    const stale = io.sockets.sockets.get(staleId);
    if (stale) {
      // Evicting the room membership is enough; force-disconnecting would make
      // a duplicated tab reconnect and steal the slot back, forever.
      stale.emit('room:error', {
        message: 'This session was resumed on another tab.',
        code: 'SESSION_TAKEN_OVER'
      });
      stale.leave(room.roomCode);
    }
  }

  socket.emit('room:joined', {
    roomCode: room.roomCode,
    label: slot.label,
    token: slot.token,
    peers: publicPeers(room),
    resumed: true
  });
  socket.emit('session:history', { history: publicHistory(room) });
  socket.to(room.roomCode).emit('room:peer_reconnected', { label: slot.label });

  return { room, slot };
}

/** Unexpected drop: hold the slot open for GRACE_MS before ending the session. */
function handleDisconnect(io, socket, rooms) {
  const room = getRoomBySocketId(rooms, socket.id);
  if (!room) return;
  const slot = getSlotBySocketId(room, socket.id);
  if (!slot) return;

  slot.status = 'disconnected';
  slot.socketId = null;
  slot.disconnectedAt = Date.now();

  failTransfers(io, room, slot.label);

  io.to(room.roomCode).emit('room:peer_disconnected', {
    label: slot.label,
    graceMs: GRACE_MS
  });

  slot.graceTimer = setTimeout(() => {
    slot.graceTimer = null;
    if (slot.status !== 'disconnected') return;
    detachSlot(io, room, slot, rooms, 'timeout');
  }, GRACE_MS);

  if (typeof slot.graceTimer.unref === 'function') slot.graceTimer.unref();
}

/** Deliberate exit (Leave button): no grace, the slot goes immediately. */
function leaveRoom(io, socket, rooms) {
  const room = getRoomBySocketId(rooms, socket.id);
  if (!room) return;
  const slot = getSlotBySocketId(room, socket.id);
  if (!slot) return;

  socket.leave(room.roomCode);
  detachSlot(io, room, slot, rooms, 'left');
}

module.exports = {
  GRACE_MS,
  QUEUE_MAX_ITEMS,
  QUEUE_MAX_BYTES,
  ADJECTIVES,
  NOUNS,
  addHistoryItem,
  releasePayload,
  hasRetainedPayload,
  generateRoomCode,
  createRoom,
  joinRoom,
  rejoinRoom,
  leaveRoom,
  handleDisconnect,
  getRoomBySocketId,
  getSlotBySocketId,
  getOtherSlot,
  findHistoryItem,
  publicItem,
  publicHistory,
  publicPeers,
  payloadSize,
  trackPayload
};
