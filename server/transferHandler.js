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

  // Auto-deliver: no accept/decline step. Transfers go straight to the peer.
  const item = {
    ...transferItem,
    status: 'delivered',
    senderId: socket.id,
    timestamp: Date.now()
  };

  room.history.push(item);

  // Receiver gets the full payload.
  io.to(other.socketId).emit('share:delivered', { transferItem: item });

  // Sender gets the same notification without payload (they already have it locally).
  io.to(socket.id).emit('share:delivered', {
    transferItem: { ...item, payload: null }
  });
}

module.exports = {
  handleShareRequest
};
