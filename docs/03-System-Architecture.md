# 03 — System Architecture

Version 0.1 · 27 Nov 2026

## 1. Design principles

1. **Local-first.** Each device holds its own complete, encrypted copy of the user's data. No server is required for the app to work.
2. **One codebase for the UI.** The PWA is the app on every platform. Native capabilities are added by *companions* (Android app, Windows hub) that the PWA talks to through a single "capabilities" interface — not by rewriting the UI.
3. **Everything is a plugin.** AI providers, integrations, tools and data modules register themselves in registries. A new module = a new folder + one registration line. No rewrite.
4. **Every action goes through one gate.** All tool calls pass the Permission check and, if sensitive, the Confirmation gate. There is no second path.
5. **Honest UI.** A capability that is not available on the current device is shown as unavailable with the reason (from the Capability Check), never as a fake button.

## 2. System context

```mermaid
flowchart LR
  user((User))
  subgraph phone[Android phone]
    pwaP[PWA in Chrome]
    comp[Android companion app<br/>Capacitor + Kotlin plugins]
  end
  subgraph pc[Windows PC]
    pwaD[PWA in Chrome/Edge]
    hub[Local hub - Node.js<br/>localhost only]
    ollama[Ollama local models]
  end
  subgraph free[Free external services - optional, user's own accounts]
    gem[Gemini API]
    oth[Groq / OpenRouter free models]
    goog[Google APIs: Gmail, Calendar, Drive, Docs, Sheets, YouTube]
    ms[Microsoft Graph]
    misc[Telegram, GitHub, Trello, Notion, Wikipedia]
  end
  user --> pwaP & pwaD
  pwaP <--> comp
  pwaD <--> hub
  hub --> ollama
  pwaP & pwaD --> gem & oth & goog & ms
  hub --> misc
  pwaP <-. encrypted sync via user's Drive app folder .-> pwaD
```

## 3. Layered architecture (inside the PWA)

```mermaid
flowchart TB
  subgraph UI[UI layer - app/src/ui]
    shell[App shell & router]
    views[Views: Chat, Today, Tasks, Habits, Health, Knowledge, Skills, My Data, Settings, Capability Check]
    mic[Mic status bar]
  end
  subgraph CORE[Core services - app/src/core]
    bus[Event bus]
    perm[Permission manager]
    gate[Confirmation gate]
    log[Activity & error log]
    sched[Scheduler / notifications]
    caps[Capability detector]
  end
  subgraph INTEL[Intelligence - app/src/ai, app/src/automation]
    router[AI model router]
    prov[Provider adapters]
    ctx[Context builder - memory + knowledge RAG]
    planner[Planner]
    exec[Executor + verifier]
    tools[Tool registry]
  end
  subgraph VOICE[Voice engine - app/src/voice]
    stt[STT adapters]
    tts[TTS]
    vad[VAD / barge-in]
    lang[Language detection]
  end
  subgraph DATA[Data layer - app/src/data]
    repo[Repositories per domain]
    crypto[Crypto - WebCrypto AES-GCM]
    idb[(IndexedDB)]
    syncE[Sync engine - change log]
  end
  subgraph BRIDGE[Bridges - app/src/bridges]
    andB[Android companion bridge]
    hubB[Hub bridge - HTTP on localhost]
  end
  UI --> CORE & INTEL & VOICE
  INTEL --> CORE
  exec --> tools --> perm --> gate
  tools --> BRIDGE
  INTEL --> DATA
  CORE --> DATA
  repo --> crypto --> idb
  syncE --> idb
```

## 4. Components

### 4.1 Frontend (PWA)
- Plain JavaScript ES modules + native Web Components; no framework, no build step (see `04-Technology-Stack-Decision.md`).
- Hash-based router (`#/chat`, `#/tasks`) so it works on GitHub Pages and offline.
- Service worker: cache-first for the app shell, network-only for API calls. Versioned cache names; old caches deleted on activate.
- Responsive CSS: one column on phones, side navigation from 768 px.

### 4.2 Backend
- **There is no cloud backend.** This is deliberate (zero budget, privacy).
- **Local hub** (`hub/`, Node.js, built-in `http` module): binds to `127.0.0.1` only; requires a pairing token generated on first run and pasted into the PWA. Provides endpoints that browsers cannot: `/ai/ollama`, `/fetch` (page fetching for research), `/desktop/*` (allow-listed actions), `/files/*` (allow-listed folders), `/automation/browser` (Playwright).

### 4.3 AI model router
```mermaid
flowchart LR
  req[Request + task type] --> rules{Routing rules}
  rules -->|offline| local[Local: Ollama via hub / WebLLM]
  rules -->|vision| vis[Vision-capable provider]
  rules -->|code / long| strong[Strongest available online model]
  rules -->|chat / short| fast[Fast free model]
  local & vis & strong & fast --> call[Call provider]
  call -->|ok| out[Response + provider name shown]
  call -->|error / 429 / timeout| next[Next provider in fallback list] --> call
  next -->|none left| fail[Clear failure message + saved draft]
```
- Each provider adapter implements one interface: `{ id, capabilities: ['chat','vision',...], isAvailable(), chat(messages, options) }`.
- Router input: task type, privacy level (health/personal data → local-only unless user allows), online status, user preferences.
- Provider health is tracked (recent failures, quota hits) to skip failing providers for a cooldown period.

### 4.4 Voice engine
- STT adapters: `WebSpeechSTT` (Chrome, online, tap only), `HubVoskSTT` / `CompanionSTT` (offline). TTS: `speechSynthesis` with voice/speed settings.
- VAD: energy-threshold VAD in Web Audio (foreground); Silero VAD in companion later.
- State machine: `idle → listening → processing → speaking → idle`; barge-in transitions `speaking → listening`. The mic status bar subscribes to this state (VOI-015).
- Wake word: only in companion (foreground service) and hub — never in the PWA.

### 4.5 Memory system
- Three layers: **profile memories** (explicit facts/preferences, user-approved), **episodic** (conversation and task history), **knowledge** (notes, research, documents).
- Retrieval: keyword full-text index first; embeddings added when a provider is available. Context builder respects data domains (personal / business / health) and per-request privacy.

### 4.6 Database (IndexedDB) — logical schema
```mermaid
erDiagram
  RECORD {
    string id "uuid"
    string type "task|note|habit|memory|message|log|..."
    string domain "personal|business|health|system"
    json   body "encrypted if sensitive"
    number createdAt
    number updatedAt
    number version "for sync conflicts"
    bool   deleted "tombstone"
  }
  CHANGE {
    string id
    string recordId
    string deviceId
    number lamport "logical clock"
    json   patch
  }
  SETTING { string key  json value }
  RECORD ||--o{ CHANGE : "has history"
```
- One generic record store + indexes (`type`, `domain`, `updatedAt`) keeps migrations simple. Schema version tracked; migration functions run on upgrade.

### 4.7 Authentication
- **App lock:** passphrase → PBKDF2 (WebCrypto) → master key that encrypts the data key. Optional WebAuthn fingerprint unlock.
- **Third-party:** OAuth 2.0 with PKCE / Google Identity Services token model directly in the browser — no client secret in the app. Tokens stored encrypted.

### 4.8 Integration framework
Each integration is a folder in `app/src/integrations/<name>/` exporting a manifest:
```js
{ id: 'gmail', requires: ['oauth:google'], platforms: ['pwa'], tools: [ { name: 'gmail.send', sensitive: true, ... } ] }
```
Tools are registered into the tool registry; the integration settings page is generated from the manifest; status (not connected / connected / error) comes from a real check call.

### 4.9 Automation engine
```mermaid
sequenceDiagram
  participant U as User
  participant P as Planner (AI)
  participant E as Executor
  participant G as Permission + Confirmation gate
  participant T as Tool
  U->>P: "Text Ali I'm late and remind me at 5"
  P->>E: Plan [sms.compose, reminder.create]
  E->>U: Show plan (editable)
  U->>E: Run
  E->>G: sms.compose (sensitive)
  G->>U: Confirm recipient + text?
  U->>G: Yes
  G->>T: execute
  T-->>E: result
  E->>E: verify result
  E->>U: Report ✔/✖ per step
```
- Content from emails/web pages is marked **untrusted**; instructions inside it are never executed as plan steps without user confirmation (SEC-011).
- Skills = saved plans with parameters; workflows add triggers (manual, time, Android events).

### 4.10 Notification system
- In-app scheduler (timers while open) + service worker `showNotification`.
- Android companion: `AlarmManager` exact alarms + local notifications, so reminders fire when the PWA is closed.
- Quiet hours and frequency limits applied centrally before any notification is shown.

### 4.11 Offline processing
- App shell cached; all local modules (tasks, habits, notes, health logs, search) fully offline.
- Requests needing network are queued (outbox) and run when online; UI shows queued state.
- Offline AI: hub → Ollama (PC) or WebLLM if the device has WebGPU.

### 4.12 Synchronisation
- Every change appends to a change log with `deviceId` + Lamport clock.
- Sync target: encrypted change-log files in the user's Google Drive `appDataFolder` (or LAN via hub). Data is encrypted **before** upload — Google sees only ciphertext.
- Conflict rule: per-field last-writer-wins by (lamport, deviceId); deletions are tombstones; notes with concurrent text edits keep both versions and flag for the user.

### 4.13 Security
See `07-Security-and-Privacy-Plan.md`. Architecture hooks: crypto module, permission manager, confirmation gate, activity log, untrusted-content marking, hub localhost binding + pairing token.

### 4.14 Android companion application
- Built with **Capacitor** (MIT): it wraps the same PWA code in an Android app and lets us write small Kotlin plugins for native features.
- Planned plugins: `Alarms` (exact alarms, notifications), `Telephony` (SMS, calls), `Contacts`, `HealthConnect`, `MediaButton` (headset), `ListenService` (foreground service: VAD + wake word with Vosk/openWakeWord), `NotificationReader`, `AppLauncher`, `Volume`/`SettingsPanel`.
- The PWA code asks `capabilities.has('sms.send')`; in the browser it falls back to `sms:` links, inside the companion it calls the plugin.

### 4.15 Future iOS and desktop pathways
- **iOS/iPadOS:** Step 1 = PWA in Safari (now). Step 2 = Capacitor iOS shell (same code) when a Mac becomes available; HealthKit plugin. App Store distribution requires the paid Apple Developer Program — documented as a future paid option, never mandatory.
- **Windows/macOS desktop:** Step 1 = installed PWA + hub. Step 2 (optional) = package hub + PWA with Tauri (MIT/Apache, small binaries) for a single desktop app with tray icon and global hotkey.

## 5. Source layout

```
app/                      PWA (served as static files)
  index.html  manifest.webmanifest  sw.js
  config/                 non-secret app config
  icons/
  src/
    main.js               boot: router, service worker registration
    ui/                   views and web components
    core/                 bus, permissions, confirmation, log, scheduler, capabilities
    ai/                   router + providers/
    voice/                stt, tts, vad, language
    data/                 db, repositories, crypto, sync
    automation/           planner, executor, tools/, skills/
    integrations/         one folder per integration
    bridges/              android + hub bridges
  styles/
hub/                      Windows local hub (Node.js) — Day 3+
android/                  Capacitor Android companion — Day 8+
scripts/                  dev server, icon generator, doc tools
tests/                    node:test unit tests (+ e2e later)
docs/                     this documentation
```

## 6. Extensibility check

| Future need | How it is added | Rewrite needed? |
|---|---|---|
| New AI provider | New file in `ai/providers/`, register | No |
| New integration | New folder in `integrations/` with manifest | No |
| New data module (e.g. finances) | New repository + view; generic record store | No (migration only if new index) |
| New platform (iOS) | Capacitor iOS shell + plugins behind same capability interface | No |
| Desktop single app | Tauri wrapper around PWA + hub | No |
