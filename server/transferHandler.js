const { getRoomBySocketId } = require('./roomManager');

function findOtherPeer(room, socketId) {
  return Object.values(room.peers).find((p) => p.socketId !== socketId) || null;
}

function handleShareRequest(io, socket, rooms, transferItem) {
  const room = getRoomBySocketId(rooms, socket.id);
  if (!room) return;

  const other = findOtherPeer(room, socket.id);
  if (!other) {
    socket.emit('room:error', { message: 'No peer connected to receive share.' });
    return;
  }

  // Enforce server-trusted fields
  const item = {
    ...transferItem,
    status: 'pending',
    senderId: socket.id,
    timestamp: Date.now()
  };

  room.history.push(item);

  // Send to other peer only — strip payload? Spec says send full transferItem to receiver.
  // The receiver needs the payload to render upon accept; we emit the full item.
  io.to(other.socketId).emit('share:incoming', { transferItem: item });
}

function handleShareAccept(io, socket, rooms, transferId) {
  const room = getRoomBySocketId(rooms, socket.id);
  if (!room) return;

  const item = room.history.find((t) => t.id === transferId);
  if (!item) return;

  item.status = 'accepted';

  // Notify sender that it was accepted
  io.to(item.senderId).emit('share:accepted', { transferId });

  // Deliver full payload to the accepting peer
  item.status = 'delivered';
  io.to(socket.id).emit('share:delivered', { transferItem: item });

  // Also tell the sender it was delivered (so their history shows "delivered")
  io.to(item.senderId).emit('share:delivered', {
    transferItem: { ...item, payload: null } // sender already has the payload
  });
}

function handleShareDecline(io, socket, rooms, transferId) {
  const room = getRoomBySocketId(rooms, socket.id);
  if (!room) return;

  const item = room.history.find((t) => t.id === transferId);
  if (!item) return;

  item.status = 'declined';

  io.to(item.senderId).emit('share:declined', { transferId });
}

module.exports = {
  handleShareRequest,
  handleShareAccept,
  handleShareDecline
};
