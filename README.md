# InstantShare

> Real-time file and text sharing between two devices — no login, no database, no install.

InstantShare pairs two browsers in a room and relays files (up to 50 MB) and text between them in real time over Socket.IO. Rooms live only in server memory and disappear when peers leave, so nothing is ever persisted to disk or a database.

## What it does

1. Open the app and create a room — you get a shareable code like `wolf-river-42`.
2. A second device joins with that code (a room holds a maximum of two peers, labelled `A` and `B`).
3. Drag-and-drop a file or type text; it is relayed straight to the other peer.
4. The receiver gets a **Download** (file) or **Copy** (text) action in the session history.
5. If a device drops (sleep, flaky wifi, page refresh), it has **60 seconds** to reconnect and resume the same slot, with the session history intact.
6. Press **Leave** — or let the grace window expire — and the room is cleaned up automatically.

The app has two surfaces: a marketing landing page and the app itself (reachable via **Launch the app** or `?app=1`).

## Architecture

InstantShare is a **server-mediated relay**, not browser-to-browser P2P — payloads travel through the Socket.IO server, which keeps reliability and connection handling simple.

```text
React client (Vite, 5173)  <── Socket.IO ──>  Express + Socket.IO server (3001)
                                                 In-memory Map<roomCode, Room>
                                                   peers: { A: Slot, B: Slot }
                                                   history: TransferItem[]
                                                   payloadBytes: number

Slot = { label, token, socketId, status, queue[], graceTimer }
```

- Files are read client-side with `FileReader.readAsDataURL` (base64) and sent as a single payload.
- The server sets `maxHttpBufferSize` to 50 MB to match the client-side size cap.
- There is **no accept/decline step** — transfers are delivered immediately and appended to per-room history.

### Surviving disconnects

Peers are **sessions, not sockets**. Slots are keyed by label (`A`/`B`) because socket ids change on every reconnect.

- On join the server issues a random **rejoin token**; the client keeps it in `sessionStorage` and replays it via `room:rejoin` on every reconnect. This covers dropped links, laptops waking from sleep, and plain page refreshes.
- An unexpected disconnect starts a **60 s grace window** rather than ending the room. The slot is reserved (a stranger with the code gets `ROOM_FULL`), and the peer sees `reconnecting` with a countdown instead of "session ended".
- Transfers sent during the window are **queued** (max 5 items / 25 MB) and flushed on reconnect. If the window expires, they are marked `failed` — never silently dropped.
- The room — and its history — is destroyed once no slot remains, so history survives only while someone still holds the room.
- Socket.IO's `connectionStateRecovery` is enabled as a fast path for short blips; the token rejoin is the reliable fallback, since recovery is best-effort.

### Memory

Base64 inflates payloads by ~33 %, so a 50 MB file costs ~67 MB of server RAM. To keep history available without exhausting a small instance:

- `session:history` ships **metadata only**; file payloads (and text over 64 KB) are pulled on demand via `share:fetch`.
- Each room has a **100 MB payload budget**. Over it, the oldest payloads are evicted (metadata is kept and the UI shows `expired`).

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
| `room:rejoin` | `{ roomCode, token }` |
| `share:request` | `{ transferItem }` |
| `share:fetch` | `{ itemId }` → ack `{ payload }` or `{ error }` |
| `ping:rtt` | ack-only, used for the latency readout |
| `room:leave` | — |

**Server → Client**

| Event | Payload |
| --- | --- |
| `room:joined` | `{ roomCode, label, token, peers, resumed }` |
| `session:history` | `{ history }` (payloads stripped) |
| `room:peer_joined` | `{ label }` |
| `room:peer_disconnected` | `{ label, graceMs }` |
| `room:peer_reconnected` | `{ label }` |
| `room:peer_left` | `{ label, reason }` — `left` or `timeout` |
| `share:delivered` | `{ transferItem }` |
| `share:status` | `{ ids, status }` — `queued` / `delivered` / `failed` |
| `share:expired` | `{ ids }` — payloads evicted from server memory |
| `room:error` | `{ message, code }` |
| `server:hello` | `{ codeWords }` — word lists the join screen uses to auto-insert code separators |
| `server:shutdown` | `{ message }` — sent on SIGTERM so clients reconnect promptly |

A `transferItem` carries `id`, `type` (`file`/`text`), `payload` (base64 or text), `filename`, `filesize`, `mimeType`, `timestamp`, `senderLabel`, and a server-assigned `status` (`pending` → `queued` → `delivered` / `failed`). In history, `payload` is `null` and `hasPayload` indicates whether it can still be fetched.

Error `code`s worth handling: `ROOM_NOT_FOUND`, `ROOM_FULL`, `SESSION_EXPIRED`, `SESSION_TAKEN_OVER`, `QUEUE_FULL`, `NO_PEER`.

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
| `PEER_GRACE_MS` | server | `60000` | How long a dropped peer keeps its slot |
| `ROOM_PAYLOAD_BUDGET` | server | `104857600` | Per-room payload memory cap in bytes |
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

- **Session-only state (no DB):** privacy-first and zero operational overhead; the tradeoff is that a server restart or deploy wipes every room, since rooms live in a plain `Map`.
- **Relay over true P2P:** simpler connection reliability for the MVP; the tradeoff is bandwidth passing through the server and a conservative 50 MB cap.
- **Explicit failed-transfer state:** avoids silent data loss when a peer drops mid-transfer.
- **Grace window over instant teardown:** a dropped socket is usually a blip, not an exit. Only the Leave button ends a session immediately.
- **Metadata-first history:** rejoining costs a few kilobytes instead of re-sending every file that was ever shared.

### Deploying on a free tier

Render free instances spin down after 15 minutes without inbound traffic — WebSocket messages now count, so an open room keeps the instance awake, but the first connect after an idle period takes about a minute (the client shows a "waking up" hint). Instance restarts and deploys drop all rooms regardless of the grace window.

## Roadmap

- WebRTC DataChannels for direct peer transfer (lift the 50 MB cap, true end-to-end)
- Multi-peer rooms (mesh topology)
- QR-code room join for mobile
