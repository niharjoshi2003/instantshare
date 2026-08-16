const {
  MAX_FILE_BYTES,
  MAX_TEXT_BYTES,
  CHUNK_BYTES,
  RETAIN_MAX_BYTES
} = require('./constants');

const {
  QUEUE_MAX_ITEMS,
  QUEUE_MAX_BYTES,
  GRACE_MS,
  getRoomBySocketId,
  getSlotBySocketId,
  getOtherSlot,
  findHistoryItem,
  hasRetainedPayload,
  addHistoryItem,
  releasePayload,
  payloadSize,
  publicItem,
  trackPayload
} = require('./roomManager');

// Pause every few chunks when replaying from memory so heartbeats and other
// events aren't stuck behind a burst of frames.
const REPLAY_BURST = 8;

// How long a receiver may take to accept one chunk before we give up on it.
const RECEIVER_ACK_MS = 60 * 1000;

function queuedBytes(slot) {
  return slot.queue.reduce((n, i) => n + payloadSize(i), 0);
}

function reply(ack, res) {
  if (typeof ack === 'function') ack(res);
  return res;
}

function context(rooms, socket) {
  const room = getRoomBySocketId(rooms, socket.id);
  if (!room) return null;
  const sender = getSlotBySocketId(room, socket.id);
  if (!sender) return null;
  return { room, sender, other: getOtherSlot(room, sender.label) };
}

/* ------------------------------------------------------------------ text -- */

function handleShareRequest(io, socket, rooms, transferItem) {
  const ctx = context(rooms, socket);
  if (!ctx) {
    socket.emit('room:error', { message: 'You are not in a room.', code: 'NO_ROOM' });
    return;
  }
  const { room, sender, other } = ctx;

  if (typeof transferItem.payload === 'string' && transferItem.payload.length > MAX_TEXT_BYTES) {
    socket.emit('room:error', {
      message: `Text is too long (limit ${Math.round(MAX_TEXT_BYTES / 1024)} KB).`,
      code: 'TEXT_TOO_LARGE'
    });
    socket.emit('share:status', { ids: [transferItem.id], status: 'failed' });
    return;
  }

  if (!other) {
    socket.emit('room:error', {
      message: 'No peer connected to receive share.',
      code: 'NO_PEER'
    });
    socket.emit('share:status', { ids: [transferItem.id], status: 'failed' });
    return;
  }

  const item = {
    ...transferItem,
    type: 'text',
    senderId: socket.id,
    senderLabel: sender.label,
    timestamp: Date.now(),
    status: other.status === 'online' ? 'delivered' : 'queued'
  };

  if (other.status !== 'online') {
    const overCap =
      other.queue.length >= QUEUE_MAX_ITEMS ||
      queuedBytes(other) + payloadSize(item) > QUEUE_MAX_BYTES;

    if (overCap) {
      socket.emit('room:error', {
        message: 'Peer is reconnecting and the queue is full — wait for them.',
        code: 'QUEUE_FULL'
      });
      socket.emit('share:status', { ids: [item.id], status: 'failed' });
      return;
    }

    addHistoryItem(room, item);
    trackPayload(io, room, item);
    other.queue.push(item);
    socket.emit('share:status', { ids: [item.id], status: 'queued', graceMs: GRACE_MS });
    return;
  }

  addHistoryItem(room, item);
  trackPayload(io, room, item);

  io.to(other.socketId).emit('share:delivered', { transferItem: item });
  io.to(socket.id).emit('share:delivered', {
    transferItem: { ...item, payload: null, hasPayload: item.payload != null }
  });
}

/* ----------------------------------------------------------- file chunks -- */

function handleShareStart(io, socket, rooms, meta = {}, ack) {
  const ctx = context(rooms, socket);
  if (!ctx) return reply(ack, { error: 'You are not in a room.' });
  const { room, sender, other } = ctx;

  const { id, filename, filesize, mimeType, totalChunks } = meta;
  if (!id || !Number.isFinite(filesize) || filesize < 0) {
    return reply(ack, { error: 'Malformed transfer.' });
  }
  if (filesize > MAX_FILE_BYTES) {
    return reply(ack, {
      error: `File is too large (limit ${Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB).`
    });
  }
  if (room.transfers.has(id)) return reply(ack, { error: 'Transfer already in progress.' });
  if (!other) return reply(ack, { error: 'No peer connected to receive share.' });

  const retain = filesize <= RETAIN_MAX_BYTES;

  // Big files can't be parked in memory while a peer reconnects.
  if (other.status !== 'online' && !retain) {
    return reply(ack, {
      error: 'Peer is reconnecting — wait for them before sending a large file.'
    });
  }
  if (other.status !== 'online' && other.queue.length >= QUEUE_MAX_ITEMS) {
    return reply(ack, { error: 'Peer is reconnecting and the queue is full.' });
  }

  const item = {
    id,
    type: 'file',
    filename,
    filesize,
    mimeType: mimeType || 'application/octet-stream',
    senderId: socket.id,
    senderLabel: sender.label,
    timestamp: Date.now(),
    status: 'sending',
    totalChunks,
    payload: null,
    chunks: retain ? [] : null
  };

  addHistoryItem(room, item);
  room.transfers.set(id, {
    id,
    item,
    senderLabel: sender.label,
    receiverLabel: other.label,
    retain,
    totalChunks,
    received: 0,
    bytes: 0
  });

  if (other.status === 'online') {
    io.to(other.socketId).emit('share:incoming', { transferItem: publicItem(item) });
  }

  return reply(ack, { ok: true, retain, chunkBytes: CHUNK_BYTES });
}

function handleShareChunk(io, socket, rooms, { id, index, data } = {}, ack) {
  const ctx = context(rooms, socket);
  if (!ctx) return reply(ack, { error: 'You are not in a room.' });
  const { room, sender } = ctx;

  const transfer = room.transfers.get(id);
  if (!transfer) return reply(ack, { error: 'Unknown transfer.' });
  if (transfer.senderLabel !== sender.label) return reply(ack, { error: 'Not your transfer.' });

  const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data || []);
  transfer.bytes += buffer.length;
  transfer.received++;

  if (transfer.bytes > MAX_FILE_BYTES) {
    room.transfers.delete(id);
    transfer.item.status = 'failed';
    releasePayload(room, transfer.item);
    io.to(room.roomCode).emit('share:status', { ids: [id], status: 'failed' });
    return reply(ack, { error: 'Transfer exceeded the size limit.' });
  }

  if (transfer.retain) transfer.item.chunks[index] = buffer;

  const receiver = getOtherSlot(room, transfer.senderLabel);
  const receiverSocket =
    receiver && receiver.status === 'online'
      ? io.sockets.sockets.get(receiver.socketId)
      : null;

  // Hold the sender's ack until the receiver has taken the chunk. Without this
  // the relay absorbs the speed difference between the peers: a fast sender and
  // a slow receiver would pile the whole file into our write buffer. Deferring
  // keeps only the sender's window in flight through the server.
  if (receiverSocket) {
    receiverSocket
      .timeout(RECEIVER_ACK_MS)
      .emit('share:chunk', { id, index, data: buffer }, (err) => {
        if (!err) {
          reply(ack, { ok: true, received: transfer.received });
          return;
        }
        room.transfers.delete(id);
        transfer.item.status = 'failed';
        releasePayload(room, transfer.item);
        io.to(room.roomCode).emit('share:status', { ids: [id], status: 'failed' });
        reply(ack, { error: 'Receiver stopped responding.' });
      });
    return undefined;
  }

  return reply(ack, { ok: true, received: transfer.received });
}

function handleShareEnd(io, socket, rooms, { id } = {}, ack) {
  const ctx = context(rooms, socket);
  if (!ctx) return reply(ack, { error: 'You are not in a room.' });
  const { room, sender } = ctx;

  const transfer = room.transfers.get(id);
  if (!transfer) return reply(ack, { error: 'Unknown transfer.' });
  if (transfer.senderLabel !== sender.label) return reply(ack, { error: 'Not your transfer.' });

  room.transfers.delete(id);
  const item = transfer.item;
  item.status = 'delivered';

  if (transfer.retain) trackPayload(io, room, item);

  const receiver = getOtherSlot(room, transfer.senderLabel);

  if (receiver && receiver.status === 'online') {
    io.to(receiver.socketId).emit('share:complete', { id });
  } else if (receiver && transfer.retain) {
    item.status = 'queued';
    receiver.queue.push(item);
    socket.emit('share:status', { ids: [id], status: 'queued', graceMs: GRACE_MS });
    return reply(ack, { ok: true, queued: true });
  }

  socket.emit('share:status', { ids: [id], status: 'delivered' });
  return reply(ack, { ok: true });
}

function handleShareAbort(io, socket, rooms, { id, reason } = {}) {
  const ctx = context(rooms, socket);
  if (!ctx) return;
  const { room, sender } = ctx;

  const transfer = room.transfers.get(id);
  if (!transfer || transfer.senderLabel !== sender.label) return;

  room.transfers.delete(id);
  transfer.item.status = 'failed';
  releasePayload(room, transfer.item);
  io.to(room.roomCode).emit('share:status', { ids: [id], status: 'failed', reason });
}

/* -------------------------------------------------------------- delivery -- */

/** Push a retained item to one socket, paced so it can't stall the connection. */
async function replayItemTo(io, socketId, item) {
  io.to(socketId).emit('share:incoming', { transferItem: publicItem(item) });

  const chunks = item.chunks || [];
  for (let i = 0; i < chunks.length; i++) {
    if (!chunks[i]) continue;
    io.to(socketId).emit('share:chunk', { id: item.id, index: i, data: chunks[i] });
    if (i % REPLAY_BURST === REPLAY_BURST - 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
  }

  io.to(socketId).emit('share:complete', { id: item.id });
}

/** Deliver everything that piled up while this peer was away. */
async function flushQueue(io, room, slot) {
  if (!slot.queue.length) return;

  const items = slot.queue.splice(0, slot.queue.length);
  const ids = [];

  for (const item of items) {
    item.status = 'delivered';
    ids.push(item.id);
    if (item.type === 'file') {
      await replayItemTo(io, slot.socketId, item);
    } else {
      io.to(slot.socketId).emit('share:delivered', { transferItem: item });
    }
  }

  const sender = getOtherSlot(room, slot.label);
  if (sender && sender.socketId) {
    io.to(sender.socketId).emit('share:status', { ids, status: 'delivered' });
  }
}

/** History arrives without payloads; the receiver pulls bytes only when needed. */
function handleFetchRequest(io, socket, rooms, itemId, ack) {
  const respond = (res) => {
    if (typeof ack === 'function') ack(res);
    else socket.emit('share:payload', { itemId, ...res });
  };

  const room = getRoomBySocketId(rooms, socket.id);
  if (!room) return respond({ error: 'You are not in a room.' });

  const item = findHistoryItem(room, itemId);
  if (!item) return respond({ error: 'Transfer not found.' });
  if (!hasRetainedPayload(item)) return respond({ error: 'Payload is no longer available.' });

  if (item.type === 'text') return respond({ payload: item.payload });

  // Files come back over the same chunk stream the client already handles.
  respond({ streaming: true });
  replayItemTo(io, socket.id, item);
  return undefined;
}

module.exports = {
  handleShareRequest,
  handleShareStart,
  handleShareChunk,
  handleShareEnd,
  handleShareAbort,
  handleFetchRequest,
  flushQueue
};
