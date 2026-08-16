const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const roomManager = require('./roomManager');
const transferHandler = require('./transferHandler');
const limits = require('./constants');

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
  // Files arrive as small chunks, so no single message needs to be big.
  maxHttpBufferSize: limits.MAX_HTTP_BUFFER,
  // Defaults (25s/20s) hang up on connections that are merely slow or briefly
  // stalled. The wider timeout rides those out; genuine drops are handled by
  // the peer grace window instead.
  pingInterval: 25000,
  pingTimeout: 60000,
  // Fast path for short blips: restores socket.id, rooms and missed packets.
  // Recovery is best-effort, so room:rejoin remains the reliable fallback.
  connectionStateRecovery: {
    maxDisconnectionDuration: roomManager.GRACE_MS,
    skipMiddlewares: true
  }
});

// Map<roomCode, Room>
const rooms = new Map();

app.get('/health', (req, res) => {
  const mem = process.memoryUsage();
  res.json({
    ok: true,
    rooms: rooms.size,
    peers: [...rooms.values()].reduce(
      (n, r) => n + Object.keys(r.peers).length,
      0
    ),
    // Relaying big files makes memory the resource worth watching.
    memory: {
      rssMb: Math.round(mem.rss / (1024 * 1024)),
      heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024))
    },
    retainedMb: Math.round(
      [...rooms.values()].reduce((n, r) => n + r.payloadBytes, 0) / (1024 * 1024)
    )
  });
});

if (IS_PROD) {
  const clientDist = path.join(__dirname, '..', 'client', 'dist');
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

io.on('connection', (socket) => {
  console.log(`[connect] ${socket.id}${socket.recovered ? ' (recovered)' : ''}`);

  // The client uses these to auto-complete the separators as a code is typed,
  // and to enforce the same transfer limits the server does.
  socket.emit('server:hello', {
    codeWords: { adjectives: roomManager.ADJECTIVES, nouns: roomManager.NOUNS },
    limits: {
      maxFileBytes: limits.MAX_FILE_BYTES,
      maxTextBytes: limits.MAX_TEXT_BYTES,
      chunkBytes: limits.CHUNK_BYTES,
      chunkWindow: limits.CHUNK_WINDOW,
      warnBytes: limits.WARN_BYTES,
      retainMaxBytes: limits.RETAIN_MAX_BYTES
    }
  });

  socket.on('room:create', ({ roomCode } = {}) => {
    let code = roomCode;
    if (!code) {
      // generate unique code
      do {
        code = roomManager.generateRoomCode();
      } while (rooms.has(code));
    } else if (rooms.has(code)) {
      socket.emit('room:error', {
        message: 'Room already exists.',
        code: 'ROOM_EXISTS'
      });
      return;
    }
    roomManager.createRoom(rooms, code);
    roomManager.joinRoom(io, socket, code, rooms);
  });

  socket.on('room:join', ({ roomCode } = {}) => {
    if (!roomCode || typeof roomCode !== 'string') {
      socket.emit('room:error', {
        message: 'Invalid room code.',
        code: 'INVALID_CODE'
      });
      return;
    }
    roomManager.joinRoom(io, socket, roomCode.trim().toLowerCase(), rooms);
  });

  socket.on('room:rejoin', ({ roomCode, token } = {}) => {
    const resumed = roomManager.rejoinRoom(
      io,
      socket,
      { roomCode: roomCode && roomCode.trim().toLowerCase(), token },
      rooms
    );
    if (resumed) {
      console.log(`[rejoin] ${socket.id} -> ${resumed.room.roomCode}`);
      transferHandler.flushQueue(io, resumed.room, resumed.slot);
    }
  });

  socket.on('share:request', ({ transferItem } = {}) => {
    if (!transferItem || !transferItem.id) return;
    transferHandler.handleShareRequest(io, socket, rooms, transferItem);
  });

  socket.on('share:start', (meta, ack) => {
    transferHandler.handleShareStart(io, socket, rooms, meta, ack);
  });

  socket.on('share:chunk', (payload, ack) => {
    transferHandler.handleShareChunk(io, socket, rooms, payload, ack);
  });

  socket.on('share:end', (payload, ack) => {
    transferHandler.handleShareEnd(io, socket, rooms, payload, ack);
  });

  socket.on('share:abort', (payload) => {
    transferHandler.handleShareAbort(io, socket, rooms, payload);
  });

  socket.on('share:fetch', ({ itemId } = {}, ack) => {
    if (!itemId) return;
    transferHandler.handleFetchRequest(io, socket, rooms, itemId, ack);
  });

  socket.on('ping:rtt', (ack) => {
    if (typeof ack === 'function') ack(Date.now());
  });

  socket.on('room:leave', () => {
    roomManager.leaveRoom(io, socket, rooms);
  });

  socket.on('disconnect', (reason) => {
    console.log(`[disconnect] ${socket.id} · ${reason}`);
    roomManager.handleDisconnect(io, socket, rooms);
  });
});

server.listen(PORT, () => {
  console.log(`InstantShare server listening on http://localhost:${PORT}`);
});

// Hosts replace instances on deploy; tell clients so they reconnect promptly
// instead of waiting for a ping timeout.
function shutdown(signal) {
  console.log(`[shutdown] ${signal}`);
  io.emit('server:shutdown', { message: 'Server is restarting.' });
  io.close(() => {
    server.close(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
