# InstantShare

> Real-time file and text sharing between two devices — no login, no database, no install.

InstantShare pairs two browsers in a room and relays files (up to 50 MB) and text between them in real time over Socket.IO. Rooms live only in server memory and disappear when peers leave, so nothing is ever persisted to disk or a database.

## What it does

1. Open the app and create a room — you get a shareable code like `wolf-river-42`.
2. A second device joins with that code (a room holds a maximum of two peers, labelled `A` and `B`).
3. Drag-and-drop a file or type text; it is relayed straight to the other peer.
4. The receiver gets a **Download** (file) or **Copy** (text) action in the session history.
5. Close the tab or leave, and the room is cleaned up automatically.

The app has two surfaces: a marketing landing page and the app itself (reachable via **Launch the app** or `?app=1`).

## Architecture

InstantShare is a **server-mediated relay**, not browser-to-browser P2P — payloads travel through the Socket.IO server, which keeps reliability and connection handling simple.

```text
React client (Vite, 5173)  <── Socket.IO ──>  Express + Socket.IO server (3001)
                                                 In-memory Map<roomCode, Room>
                                                   peers: { A, B }
                                                   history: TransferItem[]
```

- Files are read client-side with `FileReader.readAsDataURL` (base64) and sent as a single payload.
- The server sets `maxHttpBufferSize` to 50 MB to match the client-side size cap.
- There is **no accept/decline step** — transfers are delivered immediately and appended to per-room history.
- On disconnect, pending transfers are cancelled and in-flight items from the leaver are marked `failed` (no silent drops).

## Tech stack

- **Client:** React 18, Vite 5, Tailwind CSS 3, Framer Motion, socket.io-client 4.7
- **Server:** Node.js (>=18), Express 4, Socket.IO 4.7
- **Deploy:** Vercel (static client) + Render/Railway/Fly (WebSocket server)
- **Monorepo:** root scripts orchestrate `client/` and `server/` via `concurrently`

## Socket.IO events

**Client → Server**

| Event | Payload |
| --- | --- |
| `room:create` | `{ roomCode? }` |
| `room:join` | `{ roomCode }` |
| `share:request` | `{ transferItem }` |
| `room:leave` | — |

**Server → Client**

| Event | Payload |
| --- | --- |
| `room:joined` | `{ roomCode, label, peers }` |
| `session:history` | `{ history }` |
| `room:peer_joined` | `{ label }` |
| `room:peer_left` | `{ label }` |
| `share:delivered` | `{ transferItem }` |
| `room:error` | `{ message }` |

A `transferItem` carries `id`, `type` (`file`/`text`), `payload` (base64 or text), `filename`, `filesize`, `mimeType`, `timestamp`, and a server-assigned `status`.

## Run locally

```bash
npm install
cd client && npm install
cd ../server && npm install
cd ..
npm run dev
```

- Client: `http://localhost:5173`
- Server: `http://localhost:3001`
- Health check: `GET /health` → `{ ok: true, rooms }`

Open two tabs (or two devices on the same network): create a room in one, join with the code in the other.

### Single-host production

```bash
cd client && npm run build
cd ..
NODE_ENV=production node server/index.js
```

When `NODE_ENV=production`, the server serves the built client from `client/dist`.

## Deployment (split)

Vercel cannot host a long-lived WebSocket server, so deploy the pieces separately:

1. **Server → Render** (root dir `server`, build `npm install`, start `npm start`). Note the public URL.
2. **Client → Vercel** (`vercel.json` is picked up automatically). Set `VITE_SERVER_URL` to the server URL **at build time**.
3. Set `CLIENT_ORIGIN` on the server to your Vercel domain.

## Environment variables

| Variable | Side | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | server | `3001` | Server port |
| `NODE_ENV` | server | `development` | `production` serves built client |
| `CLIENT_ORIGIN` | server | `*` in prod | Comma-separated allowed CORS origins |
| `VITE_SERVER_URL` | client (build-time) | `http://localhost:3001` on localhost | Public URL of the Socket.IO server (required for production builds) |

## Project structure

```text
instantshare/
├── client/            # React + Vite app
│   └── src/
│       ├── hooks/useSocket.js   # all Socket.IO logic
│       ├── components/          # RoomJoin, Room, DropZone, SessionHistory, Marketing/, ui/
│       └── App.jsx              # marketing <-> app routing
├── server/            # Express + Socket.IO
│   ├── index.js       # entry, CORS, health, static serving
│   ├── roomManager.js # room codes, join/leave, cleanup
│   └── transferHandler.js # relay logic
├── vercel.json        # client deploy config
└── package.json       # root scripts (concurrently)
```

## Design decisions

- **Session-only state (no DB):** privacy-first and zero operational overhead; the tradeoff is no history after disconnect.
- **Relay over true P2P:** simpler connection reliability for the MVP; the tradeoff is bandwidth passing through the server and a conservative 50 MB cap.
- **Explicit failed-transfer state:** avoids silent data loss when a peer drops mid-transfer.

## Roadmap

- WebRTC DataChannels for direct peer transfer (lift the 50 MB cap, true end-to-end)
- Multi-peer rooms (mesh topology)
- QR-code room join for mobile
