<div align="center">

# 📊 ccusage-app

**🌐 言語 / Language:** [日本語](README.md) ・ **English**

A viewer to check your LLM (Claude Code / Codex, etc.) token usage and cost **📱 from your phone or browser**. ✨

</div>

[ccusage](https://github.com/ryoppippi/ccusage) is "a CLI that reads the JSONL logs in your PC's home directory,"
so it can't work on a phone alone. This project keeps **the logs and aggregation on the PC, and lets the phone just "go look at them"** (self-hosted).

- ☁️ **No cloud.** Viewable only while the PC is on and the relay server is running.
- 🧮 Aggregation and cost calculation are **delegated entirely to ccusage** (not reimplemented). The relay just returns the JSON as-is.
- 🔐 Only **aggregated usage values** are exposed (date / tokens / cost / model name). **Conversation contents are never shown.**

## 📸 Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/images/daily.png" width="240" alt="DAILY tab"><br><sub>📅 <b>DAILY</b> · per-model stacked bars + legend</sub></td>
    <td align="center"><img src="docs/images/cumulative.png" width="240" alt="CUMUL line chart"><br><sub>📈 <b>CUMUL</b> · cumulative cost line</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/blocks-live.png" width="240" alt="BLOCKS LIVE"><br><sub>🔴 <b>BLOCKS</b> · LIVE projection & burn rate</sub></td>
    <td align="center"><img src="docs/images/session.png" width="240" alt="SESSION tab"><br><sub>🧵 <b>SESSION</b> · per-session</sub></td>
  </tr>
</table>

## 🏗️ Architecture

```
[PC (Windows 11) — must be running]
  ccusage (aggregates ~/.claude/projects/**/*.jsonl)
  server/  relay server (Node + Hono, :4000)
     └ GET /api/usage returns ccusage's JSON (Bearer auth)
            │  same Wi-Fi (e.g. 192.168.3.12)
            │  from outside: Tailscale (VPN) into the home LAN → docs/REMOTE-ACCESS.md
  [phone / browser] app/  Expo viewer (React Native + TS)
     └ fetches the relay → totals / daily・weekly・monthly + per-model stacked bars
```

| | Tech |
|---|---|
| 🖥️ Relay server `server/` | Node 22+ / Hono. Bearer auth, input validation, 60s cache |
| 📱 Viewer `app/` | Expo **SDK 54** / React Native 0.81 / React 19.1 / TypeScript. iOS / Android / Web |

## ✨ Features

- 🔀 **Source switch**: claude / codex
- 📆 **Period switch**: daily / weekly / monthly / session / blocks
- 💰 Total cost & tokens, plus a per-period list (session = per session / blocks = per 5-hour window)
- 📊 **Per-model stacked bar chart + legend** (colors assigned deterministically by modelName, so they don't shift when ranking changes). blocks has no per-model breakdown, so it's single-color
- 📈 **Chart mode toggle `BARS ⇄ CUMUL`**: in addition to per-period stacked bars, switch to a **cumulative line** of cost accumulated over time (monotonically rising, endpoint = total)
- 🎨 In-row per-model tokens and a relative cost bar (colored by model). session includes a hint to tell same-day entries apart
- 🔴 **The in-progress (active) blocks window** shows a `● LIVE` badge plus projected landing cost, time remaining, and burn rate
- 🔄 Pull-to-refresh / error states for 401, timeouts, etc.

## 🚀 Quick Start

### 1. 🖥️ Relay server

```powershell
cd server
npm install
Copy-Item .env.example .env     # open .env and set API_TOKEN to a long random string
npm start
```

### 2. 📱 Viewer (Expo)

```powershell
cd app
npm install
```

**🌐 View in a browser (no QR needed)**

```powershell
# start the relay with CORS enabled (separate terminal)
cd server; $env:ENABLE_CORS="true"; npm start
# Expo Web
cd app;    npx expo start --web
```

Open `http://localhost:8081` in a browser, then on the settings screen enter the URL
`http://localhost:4000` and your `API_TOKEN` (the same value as in .env).

**📲 View on a real phone (Expo Go, same Wi-Fi)**

```powershell
cd app; npx expo start --lan
```

- Allow inbound for Node (port 4000) in the firewall.
- On iOS scan the QR with the camera; on Android type `exp://<PC-IP>:8081` into Expo Go.
- In the app settings, enter the URL `http://<PC-IP>:4000` (the relay prints the LAN URL on startup) and your `API_TOKEN`.

> ⚠️ **Expo is pinned to SDK 54.** Since real devices run the latest Expo Go, bumping the SDK
> causes "Project is incompatible" and the device rejects it. See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

**🌍 View from outside (a different network)**

Connect securely into your home LAN with [Tailscale](https://tailscale.com/) (a WireGuard-based VPN).
Put the PC and phone on the same Tailnet, and just set the app URL to the PC's Tailscale address
(`http://100.x.x.x:4000`). No cloud storage, and no router port-forwarding required. See
**[docs/REMOTE-ACCESS.md](docs/REMOTE-ACCESS.md)**.

For detailed steps and gotchas, see **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)**.

## 🔒 Security / Handling Secrets

- 🚫 `.env` is never tracked (only `server/.env.example` is published). No API keys in the repo.
- 🗂️ Real JSONL logs and secrets live in `local/`, which is excluded as a whole folder. `samples/` holds sanitized samples only.
- 🔑 The API token is entered in-app → secure storage (SecureStore / AsyncStorage on Web).
- 🛡️ Auth is a Bearer token. If `API_TOKEN` is unset, it binds to `127.0.0.1` only (so it's never exposed to the LAN without auth).

## 📚 Documentation

- 🛠️ [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — dev workflow, commands, gotchas
- 🌍 [docs/REMOTE-ACCESS.md](docs/REMOTE-ACCESS.md) — remote access (Tailscale) steps & security
- 🗺️ [PROJECT_PLAN.md](PROJECT_PLAN.md) — spec, architecture, phase plan
- 📍 [docs/STATUS.md](docs/STATUS.md) — current status

## 📄 License

[MIT](LICENSE) © valisolaris
