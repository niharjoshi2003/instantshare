# InstantShare

> Files at the speed of thought.
> Browser-to-browser file & text relay over WebSockets. No login. No database. No install.

<!-- Replace with a real screenshot or GIF after deploying:
     1. Deploy the app
     2. Take a screen-recording of the marketing landing + room flow
     3. Drop it into client/public/og.png and docs/screenshot.png
     4. Uncomment the line below -->
<!-- ![InstantShare hero](docs/screenshot.png) -->

A browser-based, real-time file & text sharing tool between two devices on any
network. AirDrop UX inside a browser, with a TeamViewer-style room/session model.

## Highlights

- **Cyber-neon UI** with mesh gradients, animated peer-connection visualization,
  scanlines, and motion via Framer Motion.
- **Marketing landing page** + redesigned in-app experience.
- **Real-time** Socket.io transport, sub-100ms relay on a healthy connection.
- **Zero state** — rooms live in memory, die on disconnect. No DB, no logins.
- **50MB** per transfer (file or text). WebRTC DataChannels on the roadmap.

## Stack

- **Client**: React 18, Vite, TailwindCSS, Framer Motion, lucide-react
- **Server**: Node.js, Express, Socket.io
- **Transports**: Base64 over Socket.io (WebRTC planned)
- **Hosting**: Vercel (client static) + Render (server, WebSocket-friendly)
- **Monorepo**: `/client` and `/server`

## Folder structure

```
instantshare/
├── client/                       # React + Vite app
│   ├── public/                   # Drop og.png, screenshot.png here
│   └── src/
│       ├── components/
│       │   ├── Marketing/
│       │   │   ├── Landing.jsx       # Composes the marketing page
│       │   │   ├── Hero.jsx          # Hero + boot log + peer viz
│       │   │   ├── Bento.jsx         # 6-card asymmetric features
│       │   │   ├── HowItWorks.jsx    # 3-step flow
│       │   │   ├── DemoPreview.jsx   # Neon "monitor" demo frame
│       │   │   ├── TechStack.jsx     # Marquee of tech badges
│       │   │   └── Footer.jsx        # Final CTA + foot
│       │   ├── ui/
│       │   │   ├── NeonButton.jsx    # Magnetic neon CTA
│       │   │   ├── NeonCard.jsx      # Frosted card w/ neon edge
│       │   │   ├── PeerConnectionViz.jsx  # SVG peer wire + packets
│       │   │   ├── PeerWire.jsx      # Compact inline wire
│       │   │   ├── MeshGradient.jsx  # Animated gradient backdrop
│       │   │   ├── GridFloor.jsx     # Synthwave perspective grid
│       │   │   ├── Scanlines.jsx     # CRT scanline overlay
│       │   │   ├── CursorGlow.jsx    # Mouse-tracking spotlight
│       │   │   └── Icons.jsx         # Inline brand SVGs
│       │   ├── RoomJoin.jsx          # Create / join room
│       │   ├── Room.jsx              # In-room experience
│       │   ├── DropZone.jsx          # File / text transmit panel
│       │   ├── SessionHistory.jsx    # Timeline of transfers
│       │   ├── StatusBadge.jsx
│       │   └── EventLog.jsx
│       ├── hooks/useSocket.js
│       ├── App.jsx                   # Marketing ↔ App routing
│       └── main.jsx
├── server/                           # Express + Socket.io
│   ├── index.js
│   ├── roomManager.js
│   └── transferHandler.js
├── vercel.json                       # Client deploy config
├── package.json                      # Root scripts (concurrently)
└── README.md
```

## Getting started

### 1. Install dependencies

```bash
npm install
cd client && npm install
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

The first thing you'll see is the **marketing landing page**. Click **Launch
the app** (or visit `?app=1` directly) to enter the room flow.

Open two browser tabs (or two laptops on the same LAN). On the first tab click
**Create new room** and copy the room code. On the second tab click **Join
existing room** and paste the code.

You can now:

- Drag-and-drop a file in the left panel.
- Or paste/type text in the **Text** tab.
- Transfers go straight to the other peer (no approval prompt).
- The receiver sees a **Download** (file) or **Copy** (text) button in the
  session history as soon as the item arrives.
- Watch the cyan ↔ magenta peer wire pulse a packet for every transfer.

## Production build (single host)

```bash
cd client && npm run build
cd ..
NODE_ENV=production node server/index.js
```

The server will serve `client/dist` as static files.

## Deploying to Vercel + Render (recommended)

Vercel cannot host long-lived Socket.io / WebSocket servers, so we deploy the
**client to Vercel** and the **Socket.io server to a host that supports
WebSockets** (Render, Railway, Fly.io).

### 1. Deploy the server (Render example)

1. Push this repo to GitHub.
2. On <https://render.com> → **New → Web Service** → connect the repo.
3. Settings:
   - **Root Directory**: `server`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment**:
     - `NODE_ENV` = `production`
     - `CLIENT_ORIGIN` = `https://<your-vercel-domain>.vercel.app`
4. Deploy. Note the public URL, e.g. `https://instantshare-server.onrender.com`.

### 2. Deploy the client (Vercel)

1. On <https://vercel.com> → **Add New → Project** → import the repo.
2. Vercel will pick up `vercel.json` automatically.
3. Add an environment variable:
   - `VITE_SERVER_URL` = `https://instantshare-server.onrender.com`
4. Deploy. Then go back to Render and set `CLIENT_ORIGIN` to the Vercel URL.

That's it — open the Vercel URL on two devices and share.

## Environment variables

| Var | Where | Default | Description |
| --- | --- | --- | --- |
| `PORT` | server | `3001` | Server port (Render/Railway set this for you) |
| `NODE_ENV` | server | `development` | Set to `production` in deploys |
| `CLIENT_ORIGIN` | server | `*` (in prod) | Comma-separated allowed origins for CORS |
| `VITE_SERVER_URL` | client (build-time) | `http://localhost:3001` in dev | Public URL of the Socket.io server |

## Design language

Cyber-neon, restrained. Inspired by Linear, Vercel Ship event sites, and the
Ghost-in-the-Shell terminal aesthetic. Restraint is the whole game — neon used
as accents on near-black, never flooding the screen.

- **Base**: ink `#050507`, surface `#0a0a14`, card `#0f0f1f`, border `#1a1a35`
- **Cyan** `#00f0ff` = "you" / outbound (tx)
- **Magenta** `#ff2e93` = "peer" / inbound (rx)
- **Lime** `#00ff88` = success (used sparingly)
- **Type**: `Space Grotesk` (display), `Inter` (body), `JetBrains Mono` (mono)
- **Effects**: animated mesh gradient blobs, scanlines, SVG film grain,
  cursor-tracking spotlight, neon `box-shadow` glows on hover, magnetic CTAs

The visual signature is `PeerConnectionViz` — two animated SVG nodes with
packets traveling along a curve. Status-aware (idle / connecting / connected /
transferring) and used both on the marketing page and inside the room toolbar.

## What is *not* built (by design)

- No accounts / auth
- No database / file storage
- No chat — transfers only
- No multi-file batch (one file at a time)
- No E2E encryption yet (browsers terminate TLS at the server)

## Roadmap

- WebRTC DataChannels — peer-to-peer transfers, lift the 50MB cap, true E2E
- 3+ peer rooms (mesh topology)
- QR code room join
- Drag file out of browser to OS via the File System Access API

## Edge cases handled

- Wrong room code → inline error, no navigation
- File over 50MB → blocked client-side with size error
- Peer disconnects mid-transfer → in-flight items marked `failed`
- Both tabs close → server cleans up via `disconnect`
- Same device joining the same room twice is allowed (useful for self-testing)
- Empty text paste is rejected before send
- `prefers-reduced-motion` honored — animations collapse for accessibility
