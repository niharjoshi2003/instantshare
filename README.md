# InstantShare

A browser-based, real-time file & text sharing tool between two laptops on any network. Think AirDrop UX inside a browser, with a TeamViewer-style room/session model.

- No login.
- No database.
- No persistence.
- Everything lives and dies with the room session.

## Stack

- **Client**: React 18 + Vite + TailwindCSS, Socket.io client
- **Server**: Node.js + Express + Socket.io (in-memory rooms)
- **Transfers**: Base64 over Socket.io, **50MB max** per transfer
- **Monorepo**: `/client` and `/server`

## Folder structure

```
instantshare/
├── client/                   # React + Vite app
│   └── src/
│       ├── components/
│       │   ├── RoomJoin.jsx
│       │   ├── Room.jsx
│       │   ├── TransferRequest.jsx
│       │   ├── SessionHistory.jsx
│       │   ├── DropZone.jsx
│       │   └── StatusBadge.jsx
│       ├── hooks/useSocket.js
│       ├── App.jsx
│       └── main.jsx
├── server/                   # Express + Socket.io
│   ├── index.js
│   ├── roomManager.js
│   └── transferHandler.js
├── package.json              # Root scripts (concurrently runs both)
└── README.md
```

## Getting started

### 1. Install dependencies

```bash
# from the project root
npm install

# client
cd client && npm install

# server
cd ../server && npm install

cd ..
```

### 2. Run dev servers

```bash
npm run dev
```

- Client: <http://localhost:5173>
- Server: <http://localhost:3001>

### 3. Try it

Open two browser tabs (or two laptops on the same LAN). On the first tab click **Create new room** and copy the room code. On the second tab click **Join existing room** and paste the code.

You can now:

- Drag-and-drop a file in the left panel.
- Or paste/type text in the **Text** tab.
- The other peer gets a slide-in **Accept / Decline** prompt (auto-declines after 30s).
- Once accepted, the receiver sees a **Download** (file) or **Copy** (text) button in the session history.

## Production build

```bash
cd client && npm run build
cd ..
NODE_ENV=production node server/index.js
```

The server will serve `client/dist` as static files.

## Environment variables

| Var | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Server port |
| `NODE_ENV` | `development` | Set to `production` to serve client build |
| `VITE_SERVER_URL` | `http://localhost:3001` | Override socket server URL on the client |

## Design notes

Dark utility aesthetic — VS Code meets Vercel:

- BG `#0a0a0a` · Surface `#111` · Card `#1a1a1a` · Border `#262626`
- Accent (green) `#22c55e` · Danger (red) `#ef4444`
- `JetBrains Mono` for codes/labels, `Inter` for body
- 8px card / 4px button radii, 150ms transitions

## What is *not* built (by design)

- No accounts / auth
- No database / file storage
- No chat — transfers only
- No multi-file batch (one file at a time)
- No mobile-specific UI
- No E2E encryption (out of scope for MVP)

## Edge cases handled

- Wrong room code → inline error, no navigation
- File over 50MB → blocked client-side with size error
- Peer disconnects mid-pending → pending items marked `cancelled`, accepted-but-not-delivered → `failed`
- Both tabs close → server cleans up via `disconnect`
- Same device joining the same room twice is allowed (treated as two peers — useful for self-testing)
- Empty text paste is rejected before send
