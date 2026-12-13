# NEXORA: Smart Island

NEXORA is a browser-based 3D educational adventure for a university exhibition. A student registers on a laptop, customizes an explorer, enters a low-poly island, scans a QR code, and uses a smartphone as a real-time Wi-Fi or USB controller. Missions teach data, information systems, and cybersecurity concepts. Results are stored in a local SQLite database and displayed in the admin dashboard.

## What is included

- **NEXORA World** — animated splash/loading screen, player name & school-origin onboarding with opt-in **Ingat saya** persistence and **Profile Menu** (`ProfileMenu`), Developer Profile showcase (including tech stack, 14 selected projects including **NevoraIsland** and **KARSA – Karitas Sahabat Belajar**, GitHub, and scannable Instagram QR), claymorphism **Character Studio** (`Laki-laki` / `Perempuan` options, 6 styles, 7 hairstyles including `Ponytail` & `Pigtails`, 5 hat choices, and custom colors), a full-screen 16:10 world map with 8 distinct destinations, lightweight procedural 3D islands with unique layouts/architectures/colliders, **TPP / FPP** camera toggle (`V`), clickable **`2x` / `4x` / `8x` zoom presets**, auto-follow steering camera, 5 procedural character emotes/dances (`B`), and keyboard + smartphone controls.
- **NEXORA Controller** — two connection methods: **Wi-Fi/QR** and **USB cable** (Android through ADB reverse; iPhone through Personal Hotspot over USB), with landscape touch joystick, jump, hold-to-run, interact, **`OKE` / `Batal` / `Exit`** remote screen-menu buttons (`controller:ui`), connection feedback, and reconnection.
- **NEXORA Admin** — local hashed-password authentication with persistent SQLite `admin_sessions` (surviving server restarts), real statistics, activity chart, score distribution, players, sessions, mission management, activity logs, player details, and leaderboard.
- **Three educational missions** — Data Explorer, Input–Process–Output, and a five-question Cyber Guardian quiz, plus per-biome regional discovery quizzes.
- **Persistent inventory** — Gear, Consumables, and Relics; equip/store and consumable actions are saved.
- **Local-first infrastructure** — Express, Socket.IO, better-sqlite3, and no cloud service or internet dependency for gameplay.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS |
| 3D | Three.js, React Three Fiber, Drei, React Three Rapier |
| UI motion/icons | Framer Motion, Lucide React |
| Realtime | Socket.IO |
| Backend | Node.js, Express |
| Database | SQLite through better-sqlite3 |
| QR | qrcode.react |

## Quick start

### Prerequisites

- Node.js 20.18+ or 22+ (tested with Node 22)
- npm 10+
- A phone controller connection: either a laptop/phone on the same Wi-Fi, an Android 5+ phone with USB debugging/Platform-Tools, or an iPhone with Personal Hotspot for USB mode

### Install and run

```bash
npm install
npm run dev
```

This starts:

- Frontend: `http://localhost:5173`
- Backend/API: `http://localhost:3001`
- Controller route: `/controller`
- Admin route: `/admin`

### Exhibition start flow

1. Watch the NEXORA splash screen and loading bar.
2. Enter **player name** and **school origin**, then press **Start Adventure**.
3. Choose/customize a clay explorer and press **Save & Choose Map**.
4. Select one of the eight named destinations on the full-screen map. Selection enters the 3D island directly at that destination.
5. Use the laptop controls or select **Pair phone** to connect the landscape smartphone controller.

The game map and 3D play are landscape-first. Portrait phones and tablets show a rotate-device prompt on those screens; supported browsers can also try fullscreen landscape from the prompt.

Map destinations: **Caldera Citadel, Candy Cane Isle, Violet Spore Grove, Palm Cove Hut, Mossy Ruins, Sunstone Highlands, Emerald Savannah, and Ruby Crystal Caves**. Each destination has its own visual palette, InfoCenter architecture, path network, biome props, solid Rapier primitive colliders, spawn point, educational discovery, and quiz. The player-facing interface and server messages are in Bahasa Indonesia; destination names remain proper nouns.

The SQLite schema, mission seeds, starter items, and local admin account are initialized automatically when the backend starts. The database is created at:

```text
server/database/nexora.db
```

### Production-style local run

```bash
npm run build
npm start
```

The Express server then serves the built frontend and Socket.IO on port `3001`.

## Admin access

Development defaults:

```text
Username: admin
Password: nexora2026
```

For an exhibition, set your own credentials before starting the server:

```bash
ADMIN_USERNAME=exhibition ADMIN_PASSWORD='choose-a-strong-local-password' npm run dev
```

To reset an existing local admin password:

```bash
ADMIN_USERNAME=admin ADMIN_PASSWORD='new-password' npm run admin:init
```

Passwords are hashed with bcrypt. Admin API tokens are stored in SQLite (`admin_sessions`) and expire after 12 hours. The frontend never contains the admin password.

## Phone controller setup (important)

The **Pair phone** dialog provides two explicit connection methods:

1. **Wi-Fi / QR** — laptop and phone use the same reachable network.
2. **Kabel USB** — Android uses a real `adb reverse` tunnel; iPhone uses Personal Hotspot over USB. Wi-Fi is not required for either cable path.

### Option A: Wi-Fi / QR

`localhost` on a phone refers to the phone itself. NEXORA therefore builds QR links from the laptop's LAN IPv4 address and binds both Vite and Express to `0.0.0.0`.

1. Connect the laptop and phone to the **same Wi-Fi**.
2. Start NEXORA with `npm run dev`.
3. Check the server console for the detected network address.
4. Complete the splash/name/school/character/map flow, enter the island, and click **Pair phone**.
5. Keep **Wi-Fi / QR** selected and scan the QR code with the phone camera.
6. Rotate the phone to **landscape** and keep the laptop game tab open while using the controller.

If the detected address is not reachable, find the laptop's Wi-Fi IPv4 address:

- **Windows:** `ipconfig` → Wireless LAN adapter Wi-Fi → IPv4 Address
- **macOS:** `ipconfig getifaddr en0`
- **Linux:** `hostname -I` or `ip addr`

Then explicitly set the public development URL before starting:

```bash
PUBLIC_BASE_URL=http://192.168.1.25:5173 npm run dev
```

Replace `192.168.1.25` with the laptop's actual address. For `npm start`, use port `3001` unless `PORT` was changed.

### Option B: USB cable (Android and iPhone)

The USB tab has separate **Android** and **iPhone** modes.

#### Android: ADB reverse

This mode uses **Android Debug Bridge (ADB) reverse port forwarding**. The controller opens `http://127.0.0.1:<port>` on the phone, and ADB forwards that port over the cable to NEXORA on the laptop. It is not a decorative/localhost-only QR: the server verifies the game session and runs the tunnel before reporting USB ready.

Requirements:

- Android 5.0 or newer and a data-capable USB cable
- **Developer options → USB debugging** enabled on the phone
- [Android SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools) on the laptop
- NEXORA running locally on that laptop (`npm run dev` or `npm start`), not only in a remote/cloud preview

Steps:

1. Connect and unlock the phone, then open **Pair phone → Kabel USB**.
2. Click **Aktifkan koneksi USB**.
3. Accept **Allow USB debugging** on the phone if prompted.
4. Wait for **USB siap**. NEXORA asks Android to open the controller automatically; if it does not appear, scan the displayed QR, then rotate the phone to landscape.

NEXORA looks for `adb` on `PATH`, `ANDROID_HOME`/`ANDROID_SDK_ROOT`, and the standard Android Studio SDK locations. If necessary, set `ADB_PATH` to the full executable path before starting the server.

If automatic setup cannot run, open **Perintah manual jika adb tidak terdeteksi** in the USB panel, run its command in a laptop terminal, and then scan the USB QR. For the default development port:

```bash
adb reverse tcp:5173 tcp:5173
```

For `npm start`, the default port is `3001`. Multiple attached phones are listed for selection; unauthorized/offline states are reported instead of silently choosing the wrong device. The loopback address is expected **only in Android USB mode**, after `adb reverse` is active.

#### iPhone: Personal Hotspot over USB

iOS does not expose Android-style ADB reverse to a normal browser. NEXORA therefore uses Apple's USB tethering network instead of pretending that an ADB command exists.

1. Connect the iPhone with a data cable, unlock it, and tap **Trust/Percaya** for the laptop.
2. On the iPhone, enable **Settings → Personal Hotspot → Allow Others to Join**.
3. On Windows, install **Apple Devices** or **iTunes** if the Apple USB network driver is missing. macOS normally provides the iPhone USB interface automatically.
4. Open **Pair phone → Kabel USB → iPhone**, then click **Deteksi iPhone USB**.
5. Select the detected USB address (commonly `172.20.10.x`) and scan the new QR with the iPhone Camera. Safari opens the controller through the cable.

The detector recognizes iPhone hotspot subnets and Apple/Remote NDIS/ipheth-style USB interfaces. If automatic detection is inconclusive, **Pilih alamat lain secara manual** lists the laptop addresses; select only the address created by the iPhone USB connection, not Wi-Fi/LAN. Keep Personal Hotspot enabled and allow Node.js/NEXORA through the laptop firewall. A physical iPhone may still require the Trust prompt or hotspot/carrier support before a USB address appears.

### Firewall

Allow inbound TCP traffic to:

- `5173` for the Vite frontend in development
- `3001` for Express and Socket.IO

Only do this on a trusted exhibition/local network. If your venue Wi-Fi uses client isolation, devices cannot communicate; use a dedicated travel router, a laptop-hosted hotspot, or **USB mode** instead.

## Controls

### Laptop

| Input | Action |
| --- | --- |
| W / A / S / D | Move relative to camera (camera auto-follows left/right turns) |
| Mouse drag / Arrow keys | Manually rotate & tilt camera |
| HUD `2x` / `4x` / `8x` or wheel | Set camera zoom preset (TPP/FPP) or scroll distance (TPP) |
| V | Toggle `TPP` / `FPP` camera mode |
| R | Reset camera angle & zoom |
| Space | Jump |
| Shift | Run |
| E | Interact with nearby mission / discovery object |
| B or click character | Open/close Emote & Dance picker |
| T | Open/close Quick Chat |
| I | Open/close Explorer Satchel |
| M | Open/close Mission Journal |
| Q | Open/close phone pairing |
| Escape | Close open interface |

### Multiplayer Rooms, Mini-Events, Mini-Radar & Audio

- **5–7 player rooms:** Players automatically join a public island room (`PUBLIC-1..50` with overflow) or can create/share a private room code and invite link (`?region=...&room=...`).
- **Lightweight explorer bots:** Up to 3 autonomous low-poly bots populate rooms with fewer than 3 human players so solo visitors still have company and live competition.
- **Rotating Mini-Events:**
  - **Data Orb Rush (35s):** Collect spinning cyan (`+50`) and gold (`+120`) orbs across walkable island zones.
  - **Cepat Tepat Zona A/B/C/D (3 rounds):** Stand inside the correct glowing A/B/C/D answer pad before each round timer expires (`+150` points).
- **Mini-Radar & Procedural SFX:** Live `112×112` SVG radar tracking mission stations, teammates/bots, and event orbs, paired with zero-asset Web Audio API sound effects and a mute toggle.

### Cloud Deployment (Vercel + Supabase)

- **Database:** Supabase Postgres schema (`players`, `game_sessions`, `admins`, `admin_sessions`, `missions`, `player_missions`, `inventory_items`, `player_inventory`, `activity_logs`) served by `api/index.js` on Vercel serverless functions (`vercel.json`).
- **Realtime:** `client/src/lib/realtime.ts` automatically uses Socket.IO in local Node/LAN exhibition mode and switches to Supabase Realtime (Broadcast + Presence) on Vercel deployments when `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` are configured.

### Smartphone (landscape)

- Rotate the phone sideways; a rotate-device prompt appears while the game/controller is in portrait.
- Left analog joystick: movement (desktop camera smoothly follows left/right steering)
- **Menu Layar (`OKE` / `Batal` / `Exit`)**: confirm/advance dialogs, retry/cancel, or close overlays on the laptop screen without touching the mouse
- **Jump:** tap
- **Run:** hold
- **Interact:** tap near a mission object
- Rotate/fullscreen buttons: reconnect and display options

The controller sends compact input state at approximately 30 Hz (movement frames stay in memory and are not written to SQLite) and reliable `controller:ui` events for dialog actions.

## Educational mission flow

1. **Data Explorer — Information Center**
   Interact with the Data Crystal, read the data/information lesson, and complete the mission.
2. **Input · Process · Output — Innovation Grove**
   Physically visit all three stations. Each station teaches one IPO stage. All three interactions are required by the backend before completion is accepted.
3. **Cyber Guardian — Cyber Zone**
   Answer five questions about phishing, passwords, personal data, and safe internet habits. The score and explanations are shown before saving.

Mission rewards are granted once. Replaying a mission can update its best score without farming XP.

## Database

Tables:

- `admins`
- `admin_sessions`
- `players`
- `game_sessions`
- `missions`
- `player_missions`
- `inventory_items`
- `player_inventory`
- `activity_logs`

The schema includes foreign keys, indexes, unique constraints, checks, prepared statements, and transactions for registration/reward/inventory operations. Meaningful events are logged; high-frequency movement is deliberately excluded.

To initialize or inspect the database manually:

```bash
npm run db:init
```

## Useful commands

```bash
npm run dev          # frontend + backend with reload
npm run dev:client   # Vite only
npm run dev:server   # Express + Socket.IO only
npm run build        # TypeScript check + production build
npm start            # serve production build and API
npm run db:init      # initialize schema and seed data
npm run admin:init   # reset configured admin password
npm test             # automated integration test
```

## Testing

The automated test starts an isolated temporary SQLite database and verifies:

1. Player name/school-origin registration and character persistence
2. Session creation and QR controller URL
3. Desktop/controller Socket.IO pairing
4. Real-time controller input forwarding
5. IPO evidence validation and exactly-once XP rewards
6. Inventory equip/use persistence
7. Admin authentication and real dashboard/leaderboard data

Run it with:

```bash
npm test
```

### Verification performed in this workspace

- `npm run build` (`tsc --noEmit && vite build`) — passed across all frontend routes, 3D scenes, and static assets (`client/public/instagram-qr.png`)
- `npm test` — 13/13 checks passed, including desktop/controller `controller:input` and `controller:ui` forwarding, session-validated USB pairing, simulated `adb reverse` calls, and iPhone USB interface classification
- Backend health (`/api/health`) and frontend HTTP checks — passed
- Socket.IO desktop/controller pairing, input forwarding, and UI action forwarding — passed
- Mission completion persistence and duplicate-reward protection — passed
- Inventory persistence — passed
- Admin login (with persistent `admin_sessions`), dashboard, and leaderboard — passed

A physical smartphone/browser rendering test could not be performed inside the sandbox. The landscape overlay, onboarding sequence, and USB dialog were verified through TypeScript/production builds and route smoke checks. Android USB tests use a simulated `adb` executable to verify the real endpoint, session validation, selected device, loopback controller URL, and exact `adb reverse` arguments. iPhone tests verify USB-interface classification and network API output. They do **not** prove that a physical phone accepted a Trust/RSA prompt, exposed a hotspot address, or rendered the controller. Verify the chosen connection method on the actual exhibition laptop, cable/Wi-Fi, and phone before the demonstration.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| QR opens a page on the phone but cannot connect | Confirm same Wi-Fi, disable client isolation, and allow ports 5173/3001. In the pairing dialog, open **Tidak bisa terhubung? Perbaiki alamat QR**, select the laptop LAN address, apply it, and scan the new QR. |
| QR uses `127.0.0.1` | In **Wi-Fi** mode, no usable LAN IPv4 was detected; use **Tidak bisa terhubung? Perbaiki alamat QR** or set `PUBLIC_BASE_URL=http://LAPTOP_LAN_IP:5173`. In **Android USB** mode this address is expected after `adb reverse` is active. Never use it for iPhone USB. |
| USB: `adb` not found | Install Android SDK Platform-Tools, put `adb` on PATH, set `ADB_PATH` to its full path, or run the displayed manual command. |
| USB: no/unauthorized/offline device | Use a data cable, unlock the phone, enable USB debugging, reconnect, and accept **Allow USB debugging**. Do not select a charge-only USB mode. |
| USB: more than one phone appears | Select the intended serial number in **Perangkat terdeteksi**. |
| Android USB QR opens but controller cannot connect | Confirm NEXORA runs locally on the laptop, repeat **Aktifkan koneksi USB**, and keep the laptop `/play` tab open. Remote/cloud previews cannot access ADB on your laptop. |
| iPhone USB network is not detected | Unlock the iPhone, tap **Trust**, keep Personal Hotspot enabled, reconnect the data cable, and click **Deteksi iPhone USB** again. On Windows, install Apple Devices/iTunes for the USB driver. |
| iPhone QR opens but Safari cannot connect | Select the USB address, not Wi-Fi; keep Personal Hotspot active; allow Node.js/NEXORA through the laptop firewall; and confirm the QR uses the detected USB port. |
| Phone loads an old/ended session | Return to the laptop game and open Pair phone again. The desktop automatically creates a fresh session if its saved session is rejected. |
| Controller says desktop offline | The phone reached the server but the laptop game socket is absent. Keep the laptop `/play` tab open, wait for **Desktop daring** in the pairing dialog, then tap **Coba lagi** on the phone. Reopen pairing and scan a new QR if the session was restarted. |
| 3D view is slow | Use a current Chrome/Edge browser, close other GPU-heavy tabs, and keep the laptop plugged in. The island uses low-poly geometry and capped pixel ratio. |
| Better-sqlite3 install error | Use a supported Node LTS release and reinstall with `npm install`. The project was tested with better-sqlite3 13 on Node 22. |
| Admin login fails after changing env | Run `npm run admin:init` with the same `ADMIN_USERNAME`/`ADMIN_PASSWORD`. |
| Port already in use | Stop the other process or run with `PORT=3002 CLIENT_PORT=5174` and matching Vite/network settings. |

## Project structure

```text
client/
  src/
    components/       Shared UI, mission dialog, inventory, MiniRadar
    context/          Player/session state
    game/             3D character, island, remote players, events, physics/controller scene
    pages/            Landing, Studio, Map, Game, Controller, Admin
    lib/              Typed API client, Supabase & Realtime bridge, Web Audio sound manager
api/
  index.js            Vercel serverless Express API backed by Supabase Postgres
server/
  database/           SQLite schema, initialization, seeds
  middleware/         Persistent SQLite admin token authentication
  routes/             REST API
  socket/             Session rooms, multiplayer rooms, realtime input & UI action relay
  tests/              Integration tests (exhibition flow + multiplayer + USB controller)
  utils/              LAN address detection & USB/ADB helpers
shared design tokens  Tailwind config and global styles
```

## Design reference note

The repository started empty. The referenced `stitch_pixel_perfect_ui_clone.zip` was not present in the workspace, so the three Stitch HTML files could not be inspected. The implementation uses the supplied NEXORA design tokens (Englebert, Capriola, Source Code Pro, teal/cyan/lime palette, Material-style iconography) and a low-poly visual direction. If the ZIP is added later, the React components can be aligned more closely to those HTML references without changing the backend or game architecture.

## Exhibition checklist

- [ ] Set a private admin password
- [ ] Verify `PUBLIC_BASE_URL` uses the laptop LAN IP
- [ ] Test phone pairing on the actual venue network
- [ ] Allow firewall ports on a trusted network
- [ ] Charge laptop and phone; disable sleep mode
- [ ] Open the game once before visitors arrive
- [ ] Keep a keyboard fallback ready
- [ ] Back up `server/database/nexora.db` after the event
