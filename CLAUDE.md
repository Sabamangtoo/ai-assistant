# Project guide for Claude

Jarvis-inspired personal & business AI assistant: installable PWA first, then an Android companion app (Capacitor + Kotlin) and an optional Windows "hub". Full brief: `docs/01`–`docs/08`. Deadline: **10 Dec 2026**.

## The owner
- Beginner developer. Explain simply, one step at a time, with exact commands and where to run them. No unexplained jargon.
- Make ordinary technical decisions yourself and document why; ask only when the owner must decide.
- Ask before destructive operations, paid services, or sensitive changes.

## Non-negotiable rules (from the original brief)
- **Zero budget.** Never add a paid service or paid dependency as a requirement. Document free-tier limits honestly.
- **No fake features.** Every visible control must really work, or be labelled "Not available yet".
- **Never report untested work as done.** Status labels: NOT STARTED · IN PROGRESS · IMPLEMENTED · TESTED · VERIFIED (= tested by the owner on their device) · BLOCKED · CARRIED FORWARD.
- **Never silently drop a requirement.** Scope changes need the owner's approval and go in `docs/01` §17 (change log).
- No secrets in code or Git. API keys are entered in the app and stored encrypted.
- Sensitive actions (send, delete, share, call, settings, post, submit) must go through the tool registry's confirmation gate (`app/src/core/tools.js`). Payments are never executed.
- New dependencies: record license and reason in `docs/04` §3 first. The app has zero runtime dependencies; `fake-indexeddb` is test-only.

## Commands
```powershell
npm ci              # first time only: installs the test-only dependency
npm test            # all automated tests (must pass before every commit)
npm start           # local server at http://localhost:5173 (Ctrl+C to stop)
npm run docs:trace  # regenerate docs/06 after editing docs/status.json
```

## How to work
- When you add a file under `app/src`, `app/styles` or `app/config`, add it to `SHELL` in `app/sw.js` and bump the `CACHE` version (a test checks the list).
- Requirement status lives in `docs/status.json` → run `npm run docs:trace` → doc 06 is generated. Do not edit doc 06 by hand.
- Log each day's work, exact test results and problems in `docs/08-Daily-Progress-Tracker.md`.
- Commit author for this repo: `Saba Mangtoo <361907029+Sabamangtoo@users.noreply.github.com>` (private GitHub address; never use the owner's real email in commits).
- Pushing to `main` runs the tests on GitHub and, if they pass, publishes `app/` to https://sabamangtoo.github.io/ai-assistant/

## Devices (details in docs/02 §4)
- Office PC (Day 1–2): i5-4570T, 10 GB RAM, no GPU usable for AI.
- Personal PC: **specs not yet checked** — inspect it first (OS, CPU, RAM, GPU, free disk, Node, Git).
- Phone: realme RMX2101, Android 11, Snapdragon 460, 6 GB RAM, only ~6 GB storage free. App installed from GitHub Pages. 80 offline voices incl. English, Hindi, Urdu, Punjabi (no Arabic).

## Where we are (end of Day 2, 28 Nov 2026)
- Done: all docs, PWA shell, Capability Check (incl. WebGPU adapter + speech tests), local database, passphrase encryption vault, activity log, permissions, confirmation gate, Settings screen, storage self-test. 63 tests passing.
- Waiting on owner: Day 2 phone checks (set up passphrase, storage self-test 5/5, lock/unlock timing, confirmation dialog layout).
- Next: **Day 3 — AI router + Gemini chat** (owner needs a free Gemini API key; guide them safely), Ollama setup and speed test on the PC.
- Carried forward: fingerprint unlock (SEC-005) → Day 6. Urdu/Arabic/Punjabi speech = Phase 2 (owner decision, doc 01 §17).
