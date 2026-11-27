# Assistant — Personal & Business AI (Jarvis-inspired)

A local-first, privacy-first AI assistant: an installable web app (PWA) first, with a native Android companion app and an optional Windows "hub" for things browsers can't do. Zero budget: everything is free and open source or uses free tiers of your own accounts.

**Current state (Day 1, 27 Nov 2026):** documentation + project foundation + a minimal app shell with a working *Capability Check* screen. No assistant features (chat, voice, tasks…) exist yet — they are tracked in [docs/06-Feature-Traceability-Matrix.md](docs/06-Feature-Traceability-Matrix.md).

## Documents

| # | Document |
|---|---|
| 01 | [Complete Requirements Specification](docs/01-Complete-Requirements-Specification.md) — 170 requirements with IDs |
| 02 | [Technical Feasibility Assessment](docs/02-Technical-Feasibility-Assessment.md) — incl. all 25 integrations |
| 03 | [System Architecture](docs/03-System-Architecture.md) — Mermaid diagrams |
| 04 | [Technology Stack Decision](docs/04-Technology-Stack-Decision.md) |
| 05 | [Development Roadmap](docs/05-Development-Roadmap.md) — day-by-day to 10 Dec 2026 |
| 06 | [Feature Traceability Matrix](docs/06-Feature-Traceability-Matrix.md) — generated |
| 07 | [Security and Privacy Plan](docs/07-Security-and-Privacy-Plan.md) |
| 08 | [Daily Progress Tracker](docs/08-Daily-Progress-Tracker.md) |

## Requirements

- Windows 10/11 (or macOS/Linux) with **Node.js 20 or newer** (`node --version` to check).
- Chrome or Edge.
- No `npm install` needed — the project has zero dependencies.

## Run it (step by step)

1. Open a terminal **in the project folder** (in VS Code: *Terminal → New Terminal*).
2. Start the local server:
   ```powershell
   npm start
   ```
   You should see `Assistant dev server running: http://localhost:5173/`.
3. Open <http://localhost:5173/> in Chrome or Edge.
4. To stop the server, click in the terminal and press `Ctrl+C`.

Port 5173 busy? Use another one: `$env:PORT=5180; npm start`

## Run the tests

```powershell
npm test
```

All tests use Node's built-in test runner (`tests/` folder).

## Other commands

| Command | What it does |
|---|---|
| `npm run docs:trace` | Regenerates doc 06 from docs 01 + 05 + `docs/status.json` |
| `npm run icons` | Regenerates the app icons in `app/icons/` |

## Live app

<https://sabamangtoo.github.io/ai-assistant/> — published automatically by GitHub Actions after every upload to `main`, but only if all tests pass.

## Opening it on your Android phone

The phone cannot use `http://<your-PC-IP>:5173` for app features — browsers only allow microphone, offline mode and install on **HTTPS** or `localhost`. Use the live HTTPS address above on the phone.

## Folder structure

```
app/            the PWA (HTML, CSS, JS, service worker, icons)
  config/       non-secret settings (app name, version)
  src/core/     capability detector (more core services Day 2)
  src/ui/       screens
  src/ai, voice, data, automation, integrations, bridges   (placeholders, planned)
hub/            Windows local hub (planned)
android/        Android companion app (planned)
scripts/        dev server, icon generator, doc generator
tests/          automated tests
docs/           all project documentation
```

## Safety rules built into the project

- No secrets in the code or Git. Copy `.env.example` to `.env` for local values; `.env` is ignored by Git.
- Sensitive actions (sending, deleting, sharing, calls, payments) will always require your confirmation.
- Features that don't work are labelled "Not available yet" — never shown as fake buttons.
