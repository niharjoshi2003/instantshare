const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const roomManager = require('./roomManager');
const transferHandler = require('./transferHandler');

const PORT = process.env.PORT || 3001;
const IS_PROD = process.env.NODE_ENV === 'production';

// Comma-separated list of allowed client origins, e.g.
//   CLIENT_ORIGIN="https://instantshare.vercel.app,https://my-preview.vercel.app"
// Falls back to "*" so that any deployed client can connect (transfers are room-gated anyway).
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const devOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'];

const corsOrigin = IS_PROD
  ? CLIENT_ORIGINS.length > 0
    ? CLIENT_ORIGINS
    : '*'
  : devOrigins;

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST']
  },
  maxHttpBufferSize: 50 * 1024 * 1024 // 50MB
});

// Map<roomCode, Room>
const rooms = new Map();

app.get('/health', (req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

if (IS_PROD) {
  const clientDist = path.join(__dirname, '..', 'client', 'dist');
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

io.on('connection', (socket) => {
  console.log(`[connect] ${socket.id}`);

  socket.on('room:create', ({ roomCode } = {}) => {
    let code = roomCode;
    if (!code) {
      // generate unique code
      do {
        code = roomManager.generateRoomCode();
      } while (rooms.has(code));
    } else if (rooms.has(code)) {
      socket.emit('room:error', { message: 'Room already exists.' });
      return;
    }
    roomManager.createRoom(rooms, code);
    roomManager.joinRoom(io, socket, code, rooms);
  });

  socket.on('room:join', ({ roomCode } = {}) => {
    if (!roomCode || typeof roomCode !== 'string') {
      socket.emit('room:error', { message: 'Invalid room code.' });
      return;
    }
    roomManager.joinRoom(io, socket, roomCode.trim().toLowerCase(), rooms);
  });

  socket.on('share:request', ({ transferItem } = {}) => {
    if (!transferItem || !transferItem.id) return;
    transferHandler.handleShareRequest(io, socket, rooms, transferItem);
  });

  socket.on('share:accept', ({ transferId } = {}) => {
    if (!transferId) return;
    transferHandler.handleShareAccept(io, socket, rooms, transferId);
  });

  socket.on('share:decline', ({ transferId } = {}) => {
    if (!transferId) return;
    transferHandler.handleShareDecline(io, socket, rooms, transferId);
  });

  socket.on('room:leave', () => {
    roomManager.leaveRoom(io, socket, rooms);
  });

  socket.on('disconnect', () => {
    console.log(`[disconnect] ${socket.id}`);
    roomManager.leaveRoom(io, socket, rooms);
  });
});

server.listen(PORT, () => {
  console.log(`InstantShare server listening on http://localhost:${PORT}`);
});
