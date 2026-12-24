# Scrapyard Dusk

A browser-based **3D multiplayer PvP first-person shooter** built with Three.js, React, TypeScript, Express, and WebSockets.

Create a room, share the invite link with friends, and battle up to 4 players in Free-For-All deathmatch across two maps with 5 distinct weapons.

## Features
- **Authoritative PvP Multiplayer:** Room codes, shareable invite links, live K/D leaderboard, 3-second respawn, and first-to-10-kills victory.
- **2 Playable Maps:**
  - **Scrapyard Dusk** — Sunset vehicle scrapyard with trucks, cars, oil drums, cranes, and volumetric floodlights.
  - **Floating Island** — Custom Blender `.glb` map with solid vehicles and 8 enterable buildings with furnished interiors.
- **5 Weapons (`1`–`5` or Mouse Wheel):**
  1. **M4 Carbine** — 30-round automatic rifle with red-dot sight.
  2. **G17 Pistol** — 15-round semi-auto sidearm with fast reload.
  3. **MP7 SMG** — 40-round suppressed submachine gun.
  4. **M870 Shotgun** — 6-shell pump-action shotgun (8 pellets per shot).
  5. **AWM Sniper** — 5-round bolt-action rifle with full-screen zoom scope.
- **Controls & Graphics:** Sprint, crouch, jump, aim-down-sights (ADS), fire-mode toggle, recoil/spread, post-processing bloom, and in-game sensitivity/FOV/bloom settings.

## Controls
| Key | Action |
|---|---|
| `W A S D` | Move |
| `Shift` | Sprint |
| `C` (hold) | Crouch |
| `Space` | Jump |
| `Left Click` | Shoot |
| `Right Click` | Aim Down Sights / Sniper Scope |
| `1`–`5` / Scroll | Switch Weapon |
| `R` | Reload |
| `V` | Toggle Auto / Semi Fire |
| `M` | Mute / Unmute Audio |
| `Esc` | Match Menu & Settings |

## Run Locally

**Prerequisites:** Node.js 18+

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server (Express + WebSockets + Vite):
   ```bash
   npm run dev
   ```
3. Open `http://localhost:3000` in your browser.
   - To test PvP solo, create a room, click **Copy Invite Link**, and open it in a second browser tab.

## Production Build
```bash
npm run build
NODE_ENV=production npx tsx server.ts
```
