const {
  QUEUE_MAX_ITEMS,
  QUEUE_MAX_BYTES,
  GRACE_MS,
  getRoomBySocketId,
  getSlotBySocketId,
  getOtherSlot,
  findHistoryItem,
  payloadSize,
  trackPayload
} = require('./roomManager');

function queuedBytes(slot) {
  return slot.queue.reduce((n, i) => n + payloadSize(i), 0);
}

function handleShareRequest(io, socket, rooms, transferItem) {
  const room = getRoomBySocketId(rooms, socket.id);
  if (!room) {
    socket.emit('room:error', {
      message: 'You are not in a room.',
      code: 'NO_ROOM'
    });
    return;
  }

  const sender = getSlotBySocketId(room, socket.id);
  const other = getOtherSlot(room, sender.label);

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
    senderId: socket.id,
    senderLabel: sender.label,
    timestamp: Date.now(),
    status: other.status === 'online' ? 'delivered' : 'queued'
  };

  // Peer is inside its grace window: hold the transfer until it reconnects.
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

    room.history.push(item);
    trackPayload(io, room, item);
    other.queue.push(item);

    socket.emit('share:status', {
      ids: [item.id],
      status: 'queued',
      graceMs: GRACE_MS
    });
    return;
  }

  room.history.push(item);
  trackPayload(io, room, item);

  io.to(other.socketId).emit('share:delivered', { transferItem: item });

  // The sender already holds the bytes locally.
  io.to(socket.id).emit('share:delivered', {
    transferItem: { ...item, payload: null, hasPayload: item.payload != null }
  });
}

/** Deliver everything that piled up while this peer was away. */
function flushQueue(io, room, slot) {
  if (!slot.queue.length) return;

  const items = slot.queue.splice(0, slot.queue.length);
  const ids = [];

  for (const item of items) {
    item.status = 'delivered';
    ids.push(item.id);
    io.to(slot.socketId).emit('share:delivered', { transferItem: item });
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
  if (!room) {
    respond({ error: 'You are not in a room.' });
    return;
  }

  const item = findHistoryItem(room, itemId);
  if (!item) {
    respond({ error: 'Transfer not found.' });
    return;
  }
  if (item.payload == null) {
    respond({ error: 'Payload is no longer available.' });
    return;
  }

  respond({ payload: item.payload });
}

module.exports = {
  handleShareRequest,
  flushQueue,
  handleFetchRequest
};
