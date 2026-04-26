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
    peers: {},
    history: [],
    createdAt: Date.now()
  };
  rooms.set(code, room);
  return room;
}

function getRoomBySocketId(rooms, socketId) {
  for (const room of rooms.values()) {
    if (room.peers[socketId]) return room;
  }
  return null;
}

function joinRoom(io, socket, roomCode, rooms) {
  let room = rooms.get(roomCode);

  if (!room) {
    socket.emit('room:error', { message: `Room "${roomCode}" not found.` });
    return null;
  }

  const peerCount = Object.keys(room.peers).length;
  if (peerCount >= 2) {
    socket.emit('room:error', { message: 'Room is full (max 2 peers).' });
    return null;
  }

  const label = peerCount === 0 ? 'A' : 'B';
  const peer = {
    socketId: socket.id,
    label,
    joinedAt: Date.now()
  };
  room.peers[socket.id] = peer;
  socket.join(roomCode);

  const peersPublic = Object.values(room.peers).map((p) => ({
    label: p.label,
    joinedAt: p.joinedAt
  }));

  socket.emit('room:joined', {
    roomCode: room.roomCode,
    label,
    peers: peersPublic
  });

  socket.emit('session:history', { history: room.history });

  socket.to(roomCode).emit('room:peer_joined', { label });

  return room;
}

function leaveRoom(io, socket, rooms) {
  const room = getRoomBySocketId(rooms, socket.id);
  if (!room) return;

  const peer = room.peers[socket.id];
  delete room.peers[socket.id];
  socket.leave(room.roomCode);

  // Mark any pending transfers from/to this peer as cancelled/failed.
  for (const item of room.history) {
    if (item.status === 'pending') {
      item.status = 'cancelled';
    } else if (item.status === 'accepted' && item.senderId === socket.id) {
      item.status = 'failed';
    }
  }

  io.to(room.roomCode).emit('room:peer_left', { label: peer ? peer.label : null });

  if (Object.keys(room.peers).length === 0) {
    rooms.delete(room.roomCode);
  }
}

module.exports = {
  generateRoomCode,
  createRoom,
  joinRoom,
  leaveRoom,
  getRoomBySocketId
};
