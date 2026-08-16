# InstantShare

> Real-time file and text sharing between two devices — no login, no database, no install.

InstantShare pairs two browsers in a room and relays files (up to 500 MB) and text between them in real time over Socket.IO. Rooms live only in server memory and disappear when peers leave, so nothing is ever persisted to disk or a database.

## What it does

1. Open the app and create a room — you get a shareable code like `wolf-river-42`.
2. A second device joins with that code (a room holds a maximum of two peers, labelled `A` and `B`).
3. Drag-and-drop a file or type text; it is relayed straight to the other peer, with a live progress bar and a cancel button for large files.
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

- Files are streamed as **256 KB binary chunks**, never as one large message (see below).
- Text still travels as a single `share:request`, capped at 256 KB.
- There is **no accept/decline step** — transfers are delivered immediately and appended to per-room history.

### Why files are chunked

Sending a file as one big message looks simpler but breaks in three ways, all measured:

- **It stalls the connection.** Engine.IO's heartbeat is an ordinary application message, so it queues *behind* whatever is being sent. A transfer lasting longer than `pingTimeout` (60 s) gets hung up on mid-flight. On a 10 Mbps uplink that puts the practical ceiling near 45 MB no matter how `maxHttpBufferSize` is set.
- **Base64 wastes a third of the wire.** `readAsDataURL` inflates bytes by 4/3. A 30 MB file measured at 40 MB and 737 ms as base64 versus 30 MB and 429 ms as binary.
- **The caps disagreed.** A 50 MB client cap plus base64 produced a ~67 MB message against a 50 MB `maxHttpBufferSize`, so anything over ~37.5 MB silently killed the socket.

Chunking fixes all three at once and costs nothing: 45 MB as one message measured a 141 ms latency spike, the same 45 MB as 180 chunks measured 47 ms in the same total time.

Both directions apply **backpressure**, which is what actually bounds server memory:

- The sender keeps at most 4 chunks in flight, each waiting for an ack.
- The server holds the sender's ack until the *receiver* has acked that chunk. Without this the relay absorbs the speed difference between peers, so a fast sender with a slow receiver piles the whole file into the server's write buffer.

Measured on a 300 MB relay: peak server RSS fell from 384 MB to 94 MB and worst-case latency from 336 ms to 28 ms once the receiver ack was added — while throughput *rose* from 28 to 38 MB/s.

> `connectionStateRecovery` appends a packet-offset **string** as a trailing argument to every emit. Handlers that take a second parameter must type-check it rather than assume it is an ack callback.

### Surviving disconnects

Peers are **sessions, not sockets**. Slots are keyed by label (`A`/`B`) because socket ids change on every reconnect.

- On join the server issues a random **rejoin token**; the client keeps it in `sessionStorage` and replays it via `room:rejoin` on every reconnect. This covers dropped links, laptops waking from sleep, and plain page refreshes.
- An unexpected disconnect starts a **60 s grace window** rather than ending the room. The slot is reserved (a stranger with the code gets `ROOM_FULL`), and the peer sees `reconnecting` with a countdown instead of "session ended".
- Transfers sent during the window are **queued** (max 5 items / 25 MB) and flushed on reconnect. If the window expires, they are marked `failed` — never silently dropped.
- The room — and its history — is destroyed once no slot remains, so history survives only while someone still holds the room.
- Socket.IO's `connectionStateRecovery` is enabled as a fast path for short blips; the token rejoin is the reliable fallback, since recovery is best-effort.

### Memory

A relay that can move 500 MB must not try to *hold* 500 MB. Retention is therefore selective:

- Files **≤ 25 MB** are kept in room memory as their chunk list, so a peer who reconnects can still download them. Larger files are relayed live and then forgotten — `share:fetch` reports them as unavailable.
- `session:history` ships **metadata only**; file payloads (and text over 8 KB) are pulled on demand via `share:fetch`, which replays them over the same chunk stream.
- Each room has a **100 MB payload budget**. Over it, the oldest payloads are evicted (metadata is kept and the UI shows `expired`).
- History is capped at **100 items** so the join-time replay stays small.
- `maxHttpBufferSize` is **4 MB**, not 50 MB: no single message needs to be large any more, which also removes a cheap way to make the server allocate.

`GET /health` reports `memory.rssMb`, `memory.heapUsedMb` and `retainedMb` for exactly this reason.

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
| `share:request` | `{ transferItem }` — text only |
| `share:start` | `{ id, filename, filesize, mimeType, totalChunks }` → ack `{ ok, retain }` or `{ error }` |
| `share:chunk` | `{ id, index, data }` → ack `{ ok }`; the ack is the backpressure signal |
| `share:end` | `{ id }` → ack `{ ok, queued? }` |
| `share:abort` | `{ id, reason }` |
| `share:fetch` | `{ itemId }` → ack `{ payload }` (text), `{ streaming: true }` (file), or `{ error }` |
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
| `share:delivered` | `{ transferItem }` — text |
| `share:incoming` | `{ transferItem }` — a chunked file is starting |
| `share:chunk` | `{ id, index, data }` — ack it to keep the relay flowing |
| `share:complete` | `{ id }` — all chunks sent; assemble the Blob |
| `share:status` | `{ ids, status }` — `queued` / `delivered` / `failed` |
| `share:expired` | `{ ids }` — payloads evicted from server memory |
| `room:error` | `{ message, code }` |
| `server:hello` | `{ codeWords, limits }` — word lists for code separators, plus the transfer limits the client must mirror |
| `server:shutdown` | `{ message }` — sent on SIGTERM so clients reconnect promptly |

A `transferItem` carries `id`, `type` (`file`/`text`), `payload` (text only), `filename`, `filesize`, `mimeType`, `timestamp`, `senderLabel`, and a server-assigned `status` (`sending` / `receiving` → `queued` → `delivered` / `failed`). In history, `payload` is `null` and `hasPayload` indicates whether it can still be fetched. File bytes never ride on a `transferItem`; they travel as chunks.

Error `code`s worth handling: `ROOM_NOT_FOUND`, `ROOM_FULL`, `SESSION_EXPIRED`, `SESSION_TAKEN_OVER`, `QUEUE_FULL`, `NO_PEER`, `TEXT_TOO_LARGE`.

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
- Health check: `GET /health` → `{ ok, rooms, peers, memory, retainedMb }`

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
| `MAX_FILE_BYTES` | server | `524288000` | Largest single file (500 MB); published to clients via `server:hello` |
| `RETAIN_MAX_BYTES` | server | `26214400` | Files at or under this stay in memory for re-download (25 MB) |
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
│   ├── constants.js   # size limits shared with clients via server:hello
│   ├── roomManager.js # room codes, join/leave, retention, cleanup
│   └── transferHandler.js # chunk relay, backpressure, replay
├── vercel.json        # client deploy config
└── package.json       # root scripts (concurrently)
```

## Design decisions

- **Session-only state (no DB):** privacy-first and zero operational overhead; the tradeoff is that a server restart or deploy wipes every room, since rooms live in a plain `Map`.
- **Relay over true P2P:** simpler connection reliability for the MVP; the tradeoff is that every byte passes through the server and is billed twice (in and out).
- **Chunked binary over one big message:** the only way to raise the cap without stalling heartbeats or exhausting the instance. It also buys progress bars, cancellation and resumability.
- **Selective retention:** re-download after a reconnect is worth memory for a 5 MB file and not for a 400 MB one.
- **Explicit failed-transfer state:** avoids silent data loss when a peer drops mid-transfer.
- **Grace window over instant teardown:** a dropped socket is usually a blip, not an exit. Only the Leave button ends a session immediately.
- **Metadata-first history:** rejoining costs a few kilobytes instead of re-sending every file that was ever shared.

### Deploying on a free tier

Render free instances spin down after 15 minutes without inbound traffic — WebSocket messages now count, so an open room keeps the instance awake, but the first connect after an idle period takes about a minute (the client shows a "waking up" hint). Instance restarts and deploys drop all rooms regardless of the grace window.

**Bandwidth is the real constraint on large files.** Render's Hobby plan changed on 23 April 2026 from 100 GB to **5 GB of outbound bandwidth per month**; inbound is free. Because every file is relayed, each transfer costs its own size in egress. At the 500 MB cap that is roughly ten transfers a month before Render bills $0.15/GB — or suspends the service if no payment method is on file. The client warns before sending anything over 250 MB for this reason.

## Roadmap

- WebRTC DataChannels for direct peer transfer (removes the relay bandwidth cost entirely)
- Multi-peer rooms (mesh topology)
- QR-code room join for mobile
