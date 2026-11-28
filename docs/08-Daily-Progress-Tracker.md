# 08 — Daily Progress Tracker

Status labels: NOT STARTED · IN PROGRESS · IMPLEMENTED · TESTED · VERIFIED · BLOCKED · CARRIED FORWARD.

---

## Day 2 — 28 Nov 2026 (in progress)

### Phone capability report (owner, Chrome 158 on realme RMX2101, 04:05 UTC)
- Opened from https://sabamangtoo.github.io/ai-assistant/ — HTTPS works on the phone.
- 18 of 18 browser features available; WebGPU has no usable adapter.
- **0 speech voices listed** for any language. Possible causes: Android Chrome only lists voices after first use, or the phone's text-to-speech engine is missing or disabled.

### Changes
- Voice loading now waits up to 5 s and re-checks (Android loads voices late).
- New "Test spoken replies" buttons (English, Hindi): play a sentence and report whether speech really started and finished, and which voice was used. "Reload voice list" button.
- First voice module file: `app/src/voice/voices.js` (voice choice, loading, speech test).
- New test: every app JS/CSS file must be in the offline cache list.
- Tests: `npm test` → **32 passed, 0 failed**.
- Browser check on PC: "Speak English test" → worked, using Microsoft David (offline). No console errors.

### Phone re-test (owner, 04:20 UTC)
- App **installed** and running full-screen from the home screen (`standalone: true`) → **PLT-001 VERIFIED**.
- "Speak English test" → spoke with "English United States" (offline). "Speak Hindi test" → spoke with "Hindi India" (offline). Both started and finished.
- Voice list now shows **80 offline voices**: the first report's 0 was the voices loading late, which the patient loader fixed. Includes 2 Urdu and 1 Punjabi (Gurmukhi) voice; no Arabic voice.
- Owner confirmed hearing both sentences.

### Day 2 build — data, encryption, safety

| Task | Req | Status | Evidence |
|---|---|---|---|
| Local database with versioned migrations | DATA-001 | TESTED | `app/src/data/db.js`; tests: reopen persistence, v1→v2 upgrade keeps data |
| Encryption (AES-GCM-256, PBKDF2 600k) + passphrase vault | SEC-002 | TESTED | `crypto.js`, `vault.js`; tests: ciphertext at rest, tamper detected, wrong passphrase refused, change passphrase keeps data |
| Records repository with data domains | MEM-007, SEC-001 | TESTED / IN PROGRESS | `repository.js`; health + memories + messages + secrets always encrypted; refused when locked |
| Encrypted secret storage + repository secret scan | SEC-006 | TESTED | `setSecret/getSecret`; `tests/security.test.mjs` scans all Git files |
| Activity & error log | SEC-007 | TESTED | `core/log.js`: only whitelisted short fields; clearing is itself logged |
| Permission manager | SEC-004 | TESTED | `core/permissions.js`; revoke blocks immediately |
| Tool registry + confirmation gate | SEC-003, AUT-002, AUT-006..010, SEC-011 | TESTED (gate) | `core/tools.js`: payments refused, sensitive categories enforced, only `true` counts as yes, untrusted sources always confirmed, registry frozen |
| App lock | SEC-005 | IN PROGRESS | Passphrase lock + 5-min auto-lock. Fingerprint unlock **CARRIED FORWARD** to Day 6 |
| Settings screen + storage self-test | — | TESTED | Browser test below |

**Tests:** `npm test` → **63 passed, 0 failed** (14 data, 12 core, 5 security, 8 voices, 7 pwa, 7 docs, 6 capabilities, 4 server).

**Browser test (Claude browser pane, localhost, this PC):**
- Passphrase setup: 2.1 s. Unlock: 1.6 s. The delay is deliberate, because PBKDF2 with 600,000 rounds makes guessing slow.
- Storage self-test: 5/5 pass (save/read, stored, encrypted at rest, tampering detected, test data removed).
- Lock → wrong passphrase → "Wrong passphrase", stays locked → correct passphrase unlocks.
- Clear log: confirmation dialog shows action, target and "cannot be undone"; **Cancel focused by default**; Cancel deletes nothing; Yes clears and records it.
- Permission switched off → Clear log blocked before any dialog, with a readable message.
- Reload → vault locked again (key is only kept in memory). New offline cache has 24 files; old cache removed. No console errors.
- **Not tested:** the 5-minute auto-lock timing, Export log download, phone layout of the new screens and dialog, phone self-test speed.

### Problems
- The "permission off" message showed an internal ID — fixed to show the permission's name (test added).
- `fake-indexeddb` added as a **test-only** dependency (doc 04 §3); CI now runs `npm ci` first.

### Carried forward
- Fingerprint unlock (SEC-005) → Day 6.
- Phone run of the storage self-test and Settings screens (to reach VERIFIED).

---

## Day 1 — 27 Nov 2026 (planned for 23 Nov)

### Tasks

| Task | Status | Evidence |
|---|---|---|
| T1 Requirements specification | IMPLEMENTED | doc 01: 170 requirements, all with ID/priority/platform/dependencies/acceptance/feasibility; `docs.test.mjs` checks IDs unique, 25 integrations present |
| T2 Technical feasibility | IMPLEMENTED | doc 02: matrix, platform restrictions, hardware assessment, 25-integration table, hosting, not-feasible list. Quotas marked **(verify)** — not checked against live provider pages today |
| T3 System architecture | IMPLEMENTED | doc 03 with 6 Mermaid diagrams (Mermaid rendering not checked — view in GitHub or VS Code with the recommended extension) |
| T4 Technology stack | IMPLEMENTED | doc 04 |
| T5 Environment inspection | TESTED | Commands actually run on the PC; results in doc 04 §1. Phone details still unknown |
| T6 Project foundation | TESTED | Folders, README, `.env.example`, `.gitignore`, `package.json` (0 deps), tests, git repo |
| T6 Minimal PWA, runs locally | TESTED | See test results below |
| Roadmap, traceability, security plan, this tracker | IMPLEMENTED | docs 05, 06 (generated), 07, 08 |

### Test results (actually run)

1. `node --test tests/` → **20 tests, 20 passed, 0 failed** (capabilities 4, docs 7, pwa 5, server 4).
2. Browser (Chromium in the Claude app, Windows PC), `http://localhost:5173`:
   - Service worker state `activated`; cache `assistant-shell-v1` with 11 entries.
   - Capability Check: 18 rows; 16 available; missing: Contact Picker, Web Share. 3 speech voices listed (all English on this PC).
   - No console errors.
   - 375 px mobile viewport: no horizontal overflow; navigation becomes a top bar.
   - Offline: server stopped, page reloaded → app shell rendered from cache.
3. **Owner's own Chrome 158 on the Windows PC** (report pasted by owner, 27 Nov 09:49 UTC):
   - App loads from `localhost:5173`; 17 of 18 features available (Contact Picker missing, as expected on desktop).
   - 22 voices: 3 offline (English only), 19 online Google voices. Hindi is online-only; **no Urdu, Arabic or Punjabi voice** at all → doc 02 §4.1.
   - WebGPU API present. That check was too weak (the API can exist without a usable GPU), so a real adapter check was added. In the Claude browser pane it reports **no usable adapter**; the owner's Chrome still needs re-checking.
4. Follow-up fix: Capability Check gained a WebGPU adapter test and a per-language voice table. `node --test tests/` → **24 passed, 0 failed**.
5. Owner re-ran the check in Chrome: **WebGPU — no usable adapter.** In-browser AI is not possible on the PC.
6. Phone details received: realme RMX2101, Android 11, Snapdragon 460, 6 GB RAM, ~6 GB storage free. Impact recorded in doc 02 §4.2.
7. **Scope decision (owner, 27 Nov):** spoken languages for 10 Dec = English and Hindi. Urdu, Arabic and Punjabi speech are Phase 2, deferred and not dropped. Recorded in doc 01 §17.
8. **Hosting:** code uploaded to https://github.com/Sabamangtoo/ai-assistant. The first GitHub test run failed (the test command used a folder name, which older Node versions on GitHub do not accept). It was fixed to use a file pattern, and the second run passed tests and published the app. Checked live at https://sabamangtoo.github.io/ai-assistant/: HTTPS yes, service worker activated, manifest and icons load.
9. **Not tested:** the app on the phone, PWA install prompt, tablet width.

Problem found: the first owner visit failed with `ERR_CONNECTION_REFUSED` because the dev server had been stopped after the offline test. It was restarted. Lesson: the server only runs while it is started (`npm start`).

### Problems encountered

- `sw.js` initially used `export` (not allowed in a classic service worker) — caught while writing; a test now parses `sw.js` as a classic script.
- An over-strict test flagged the word "innerHTML" inside a comment — test fixed to look for real assignments.
- Git has no global user name/email configured — first commit made with a neutral placeholder identity (see report).
- The PC is a 2-core 2013 CPU with ~10 GB RAM: local AI will be small and slow (doc 02 §4).

### Carried forward to Day 2

- Owner actions: run Capability Check on the phone (after hosting); create a free GitHub account (if none); set Git name/email; free up phone storage before Day 8 (only ~6 GB free).
- Test install on Android from the GitHub Pages address (PLT-001); phone Capability Check report.
- Check tablet width (PLT-002).
- Verify **(verify)** items in doc 02 for providers used on Days 2–3 (Gemini free tier terms & CORS, Groq, OpenRouter).
- Day 2 roadmap items: DATA-001, SEC-001..007.
