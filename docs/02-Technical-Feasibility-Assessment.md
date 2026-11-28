# 02 — Technical Feasibility Assessment

Version 0.1 · 27 Nov 2026 · Codes (FF, FL, NA, EA, HW, NF) as defined in `01-Complete-Requirements-Specification.md` §1.

> **Honesty note.** Free-tier quotas, prices and API policies change often. Numbers below are what was known at writing time and are marked **(verify)** where they must be re-checked on the provider's official page before we depend on them. Nothing here is "tested" yet — integration tests happen on the day each integration is built.

## 1. Summary

- **Most of the product is buildable at zero cost** as an installable PWA plus two free companions: a native Android app (Kotlin, sideloaded — no Play Store fee needed) and an optional Windows "hub" program.
- **Hardware is the biggest constraint for local AI.** The Windows PC is an Intel Core i5-4570T (2 cores / 4 threads, 2013), ~10 GB RAM, Intel HD 4600 graphics, no usable GPU for AI. Only small quantised models (≈1–3B parameters) will run, slowly (rough expectation: a few tokens/second — **to be measured**). Online free tiers will carry most heavy AI work; local models are the offline fallback.
- **Things that cannot be done as specified at zero budget:** direct Apple Health integration (needs a Mac + native iOS app); fully automatic WhatsApp sending without breaking WhatsApp's terms; free Claude / ChatGPT APIs (they don't exist); background wake-word in a PWA. Closest alternatives are given for each.

## 2. Feasibility matrix by feature

| Area | Req IDs | Status | Best free implementation | Main limitation |
|---|---|---|---|---|
| Tap-to-talk, TTS, voice/speed choice | VOI-004, 009, 010 | FF | Web Speech API `speechSynthesis`; `SpeechRecognition` in Chrome | Voices available depend on the phone/PC |
| Speech recognition (STT) | VOI-001, 011 | FL | Chrome `SpeechRecognition` (online, Google servers, only after tap); offline fallback: Vosk or whisper.cpp in the hub / companion | Chrome's recogniser sends audio to Google while active. Urdu/Punjabi accuracy varies — must be measured |
| Hands-free / VAD / barge-in | VOI-002, 007, 008 | FL | Web Audio energy-based VAD in PWA (foreground only); Silero VAD (open source) in companion | PWAs cannot listen in the background; echo of the assistant's own voice can trigger barge-in — needs headphones or echo cancellation (`echoCancellation: true`) |
| Wake word | VOI-003, 016 | FL+NA+HW | openWakeWord (Apache-2.0) in hub; Vosk keyword spotting in Android foreground service | Background mic on Android needs a foreground service with a permanent notification; battery cost; Play Store policy irrelevant since sideloaded. Porcupine is easier but needs a vendor access key and is not open source — optional only |
| Bluetooth headset button | VOI-005 | FL+NA | Android `MediaSession` button receiver in companion | Not possible from a PWA |
| Desktop shortcut | VOI-006 | FL | In-app keyboard shortcut (PWA); global hotkey via hub | Global shortcuts need the hub running |
| Language detection & switching | VOI-013 | FL | Ask the AI model to reply in the user's language/script; Unicode-script detection for Urdu/Arabic/Hindi; `lang` set on TTS | Roman Urdu vs English is hard to detect by script — handled by the model |
| Hybrid AI, routing, fallback | AI-001, 004, 005, 014 | FF (logic) / EA+HW (providers) | Own small router (JS) with provider adapters: Gemini, Groq, OpenRouter free models, Ollama, in-browser WebLLM | Each free tier has rate limits; router must handle 429/quota errors |
| Local models | AI-002, AI-013 | FL+HW | Ollama or llama.cpp on the PC (e.g. a 1–3B instruct model, Q4); WebLLM in browser only if WebGPU exists | PC has no WebGPU-capable GPU for AI; phone may (to be checked by the Capability Check screen) |
| Research with citations | AI-007, INT-015 | FL+EA | Search via free sources (Wikipedia API, DuckDuckGo results via hub, self-hosted SearXNG optional), fetch pages in hub, summarise with AI | Browsers block cross-site page fetching (CORS) — page fetching must go through the hub; Google's own search API is not reliably free (see INT-015) |
| Autonomous planning/execution | AUT-* | FL | Tool registry + planner prompt + executor with confirmation gate (own code) | Free models are less reliable at multi-step planning — keep plans short and user-visible |
| Open apps | DEV-001 | FL+NA | Companion: Android intents/package launcher. PWA: deep links (`https://wa.me`, `youtube.com`, `tel:`) | PWA cannot launch arbitrary apps |
| Contacts | DEV-003 | FL+NA | Companion: `READ_CONTACTS`/`WRITE_CONTACTS`. PWA: Contact Picker API (Android Chrome) — user picks, read-only | PWA cannot list or add contacts |
| Phone calls | DEV-004 | FL+NA | Companion: `CALL_PHONE` after confirmation. PWA: `tel:` link opens dialer | — |
| SMS | DEV-005, INT-003 | FL+NA | Companion: `SEND_SMS` (fine for sideloaded app). PWA: `sms:` link prefilled | Google Play only allows SMS permission for default SMS apps — irrelevant while we sideload, blocks future Play publishing of that feature |
| WhatsApp | DEV-006, INT-001 | FL | `https://wa.me/<number>?text=...` deep link (user taps Send). Optional companion AccessibilityService to press Send **only after in-app confirmation** — P2, risky | No free official API for personal accounts. WhatsApp Business Cloud API is for businesses and needs Meta business setup. Unofficial libraries (WhatsApp Web automation) break WhatsApp's terms and can get the number banned — **not used** |
| Notifications access | DEV-007 | FL+NA | Companion `NotificationListenerService` | User grants special access in Android settings |
| Wi-Fi / Bluetooth / volume | DEV-008 | FL+NA | Volume: `AudioManager` (companion). Wi-Fi/BT: Android 10+ blocks apps from toggling — open the system "Settings Panel" instead | Direct toggle not allowed for normal apps on modern Android |
| Files | DEV-009, BIZ-011 | FL | Desktop Chrome/Edge: File System Access API. Android PWA: file picker / download only. Hub: full Node.js file access in allowed folders | Android browsers lack full folder access |
| Screenshots, desktop control, browser automation | DEV-010..012, BIZ-012 | FL | Hub: `screenshot-desktop`-style capture, allow-listed commands, Playwright (Apache-2.0) | Hub must be running; 10 GB RAM limits simultaneous browser + local model |
| Email / calendar | BIZ-001, 002 | FL+EA | Gmail API, Google Calendar API, Microsoft Graph via OAuth from the PWA | Google: app stays in "Testing" mode (fine for you; up to 100 test users; sensitive-scope tokens may expire every 7 days → re-login) **(verify)** |
| Office documents | BIZ-007..009, 015, INT-005..007 | FL | Local generation in the browser: `docx` (MIT), SheetJS Community Edition (Apache-2.0), `pptxgenjs` (MIT), `pdf-lib` (MIT), `pdf.js` (Apache-2.0) | Complex formatting/macros not supported; no editing inside Microsoft apps |
| Reminders / proactive alerts | BIZ-003, PRO-*, NOT-001 | FL | In-app scheduler while open; companion `AlarmManager` + notifications when closed; Web Push is possible but needs a push sender (server) — avoided initially | A PWA alone **cannot reliably fire timed notifications when closed** (Notification Triggers API was abandoned). Android companion solves this |
| Personal development, water, nutrition, weight | PDV-*, HLT-002, 004..008 | FF | Local IndexedDB records + simple charts (own SVG, no library) | — |
| Steps, sleep, wearables | HLT-001, 003, INT-019, INT-021 | FL+NA | Health Connect (Jetpack library) in companion | Phone needs Health Connect (built in from Android 14; app on older versions). Google Fit APIs are deprecated — not used |
| Apple Health | INT-020 | NF (direct) | Alternative: import of Apple Health "Export All Health Data" zip (XML) into the PWA | HealthKit needs a native iOS app built on a Mac with Xcode; no Mac available. Free Apple ID sideloading lasts 7 days per install **(verify)** |
| Memory, knowledge, search | MEM-*, KNW-* | FF | IndexedDB + own full-text index (MiniSearch, MIT, optional); embeddings later via free API or small local model | Embedding quality offline is limited by hardware |
| Vision | VIS-* | FL+EA | Gemini (vision-capable, free tier) for images; Tesseract.js (Apache-2.0) for offline OCR; `getUserMedia` camera | Offline image *understanding* beyond OCR is not practical on this PC |
| Sync | SYN-001, 002, SEC-013 | FL+EA | Encrypted change log stored in the user's own Google Drive **app-data folder** (free, private to this app); LAN sync via hub as an alternative | Drive API quota fine for personal use; conflict handling is ours to build |
| Backups / export | SYN-003..005 | FF | Encrypted JSON file (AES-GCM, key from passphrase via PBKDF2) | Lost passphrase = unrecoverable backup (by design) |
| App lock | SEC-005 | FL | Passphrase + WebAuthn platform authenticator (fingerprint) | WebAuthn needs HTTPS; works on Android Chrome |

## 3. Platform restrictions

### 3.1 PWA (all platforms)

- Must be served over **HTTPS** (or `localhost`) for service worker, install, microphone and camera. Opening the dev server from the phone as `http://192.168.x.x` will **not** enable these. Fix: GitHub Pages (free HTTPS) or Chrome USB port-forwarding (`chrome://inspect`).
- No background execution: no background mic, no timed notifications when closed, no background sync guarantees.
- Cannot read SMS, call log, notifications, other apps' data; cannot toggle Wi-Fi/Bluetooth.
- Storage can be evicted by the browser unless `navigator.storage.persist()` is granted — the app requests it and shows the result.
- Cross-origin requests (CORS) are blocked unless the API allows them: some AI APIs do, page scraping does not → hub.

### 3.2 Android (native companion)

- **Background services:** Android 8+ limits background work. Continuous listening needs a **foreground service** with a visible notification and (Android 14+) a declared `microphone` service type. Android 12+ restricts starting foreground services from the background. Manufacturers (Xiaomi, Oppo, Samsung etc.) may kill apps aggressively — user may need to disable battery optimisation for the app.
- Exact alarms (Android 12+) need `SCHEDULE_EXACT_ALARM` / user approval.
- SMS/call permissions are "dangerous" permissions — user grants at runtime. Play Store policy would block them for a non-default-SMS app, so the companion is distributed as a **sideloaded debug/release APK** (free).
- Accessibility services can automate other apps but are powerful; used only for explicitly enabled, confirmed actions.
- Building needs Android Studio + JDK 17 + Android SDK (~5–10 GB disk). PC has ~26 GB free on C: — enough, but tight with a local AI model.

### 3.3 iOS / iPadOS

- PWA in Safari: installable via "Add to Home Screen"; Web Push supported for installed PWAs (iOS 16.4+). No `SpeechRecognition` guarantee (Safari's support is partial), no background tasks, no Contact Picker, no HealthKit, no SMS/calls beyond `tel:`/`sms:` links.
- Native iOS app needs a Mac with Xcode. Publishing to the App Store needs the paid Apple Developer Program — **not allowed by budget**. → iOS native = future pathway only.

### 3.4 Windows / macOS desktop

- PWA installs from Chrome/Edge. File System Access API available in Chromium browsers.
- Hub (Node.js) gives: local AI via Ollama, global shortcuts, screenshots, file access, VS Code control, Playwright browser automation. Runs only while the PC is on.
- macOS: same PWA; hub portable in principle but **cannot be tested** (no Mac).

## 4. Local AI hardware assessment

| Item | Found | Impact |
|---|---|---|
| CPU | i5-4570T, 2C/4T, 2.9 GHz, AVX2 yes (Haswell) | llama.cpp runs; small models only |
| RAM | ~10 GB | 1–3B Q4 models (~1–2.5 GB) OK; 7–8B Q4 (~5 GB) possible but very slow and leaves little room for browser |
| GPU | Intel HD 4600 | Not useful for AI. **Confirmed in owner's Chrome 158: WebGPU API present but no usable GPU adapter.** In-browser AI models (WebLLM) are not possible on this PC → offline AI on the PC only via Ollama in the hub |
| Disk free | C: ~26 GB, D: ~29 GB | Store models on D: |

### 4.2 Android phone (from owner's "About phone" screen, 27 Nov 2026)

| Item | Value | Impact |
|---|---|---|
| Model | realme RMX2101, realme UI 2.0 | realme UI closes background apps aggressively → companion app will need "Allow auto-launch" and battery optimisation turned off for reminders and listening (Day 8) |
| Android version | 11 (API 30) | Microphone foreground service allowed (Android 11 added the `microphone` type). Exact-alarm permission rules of Android 12+ do not apply. **Health Connect is not built in** (built in from Android 14) → must be installed from the Play Store; availability on Android 11 must be checked on Day 9 |
| Processor | Qualcomm SDM460 (Snapdragon 460), 8 cores | Entry-level chip. Fine for the app; local AI models on the phone are not practical |
| RAM | 6 GB | Enough for the PWA + companion app |
| Storage | 128 GB total, **only ~6 GB free** | Biggest phone risk: little room for offline speech models (Vosk), app data and the browser's storage quota. Owner should free space before Day 8 |
| WebGPU | **Measured 28 Nov: API present, no usable GPU adapter** | In-browser AI models are not possible on the phone, as expected |
| Browser features (Chrome 158, measured 28 Nov) | **All 18 checked features available**, including Contact Picker, Web Share, notifications, speech recognition, fingerprint (WebAuthn) | Good PWA platform. Note: Chrome reports "Android 10" in its user-agent text on purpose (privacy reduction); the real version is 11 |
| Speech voices | First check: 0 listed (voices load late on Android). After the patient loader + speech test: **80 voices, all offline** | English and Hindi test sentences **spoke offline** (28 Nov). Offline **Urdu** (ur_PK, ur_IN) and **Punjabi** (pa_IN, Gurmukhi script) voices exist on the phone → Phase 2 Urdu/Punjabi spoken replies are feasible on the phone. Punjabi voice is Indian Gurmukhi; Pakistani Shahmukhi text may not be read correctly — to test in Phase 2. **No Arabic voice** |
| Installed app (PWA) | Installed and running full-screen (`standalone: true`, 28 Nov) | PLT-001 verified on the owner's phone |

**Conclusion for AI:** neither device can run AI models in the browser. Plan: free online AI services as the main source; Ollama on the PC as the offline fallback when the PC is on; when fully offline on the phone, the non-AI features (tasks, notes, habits, reminders, spoken replies) keep working.

### 4.1 Speech voices measured on the Windows PC (owner's Chrome 158, 27 Nov 2026)

| Language | Offline voices | Online voices (need internet) |
|---|---|---|
| English | Microsoft David, Mark, Zira | Google US English, Google UK English Female/Male |
| Hindi | none | Google हिन्दी |
| Urdu | **none** | **none** |
| Arabic | **none** | **none** |
| Punjabi | **none** | **none** |

Impact on VOI-012: on this PC, spoken replies in Urdu, Arabic and Punjabi are **not possible with the current voices**. Options to test on Day 4:
1. Install extra Windows speech voices (Settings → Time & Language → Speech / Language). Which languages Windows 10 offers must be checked on the PC.
2. Android phones usually have Google Text-to-Speech with more languages — check the phone's Capability Check.
3. Offline open-source TTS in the hub (e.g. Piper, MIT — check which Urdu/Arabic/Punjabi voices exist).
4. Roman Urdu text: read with the Hindi voice (needs transliteration) or the English voice (poor accent). Quality must be judged by the owner.
Until one of these works, the app must say "No voice installed for <language>" (VOI-012 acceptance criterion), never fail silently.

**Decision:** Online free tiers are primary for quality; local small model is the offline/privacy fallback. Measure real tokens/second on Day 3 before promising any local feature.

## 5. Integration assessment (all 25)

Complexity: L = low, M = medium, H = high.

| # | Integration | Free option? | API / access requirements | Authentication | Platforms | Quotas / restrictions | Cx | Alternative if direct is unavailable |
|---|---|---|---|---|---|---|---|---|
| 1 | WhatsApp | Partly | No API for personal accounts. Business Cloud API needs a Meta business account and a separate business number | Meta app token (business only) | Deep links everywhere; companion on Android | Business API has conversation-based pricing beyond free allowances **(verify)**; unofficial automation violates terms | L (links) / H (API) | `wa.me` prefilled link + user taps Send; Android share intent |
| 2 | Gmail | Yes | Gmail API, Google Cloud project (free) | OAuth 2.0 (Google Identity Services in browser) | PWA all | Generous per-user quota **(verify)**; restricted scopes need Google verification for public apps — personal "testing" mode avoids it | M | IMAP via hub with app password (needs 2FA) |
| 3 | Google Messages / SMS | Yes (Android) | No Google Messages API; Android SMS APIs | Runtime permission | Android companion; `sms:` link in PWA | Play policy (not relevant when sideloaded) | M | `sms:` prefilled link |
| 4 | Telegram | Yes | Bot API (create bot with @BotFather) | Bot token | All (HTTP) | Rate limits per chat **(verify)**; bot can only message users who started it | L | — |
| 5 | Microsoft Word | Yes (local files) | No API needed for files; `docx` library | None | All | No live editing inside Word | L | Graph API for OneDrive files (optional) |
| 6 | Microsoft Excel | Yes | SheetJS CE | None | All | Formulas read as values/strings; no macros | L | Graph Excel API (optional) |
| 7 | Microsoft PowerPoint | Yes | `pptxgenjs` | None | All | Create only (no editing existing decks) | M | — |
| 8 | Google Docs | Yes | Docs API | OAuth | PWA | Per-user quotas **(verify)** | M | Export .docx and upload to Drive (auto-converts) |
| 9 | Google Sheets | Yes | Sheets API | OAuth | PWA | Read/write request quotas per minute **(verify)** | M | CSV upload to Drive |
| 10 | Google Drive | Yes | Drive API (incl. `appDataFolder`) | OAuth (`drive.appdata`, `drive.file` scopes — non-restricted) | PWA | 15 GB shared Google storage | M | Local file export |
| 11 | Google Calendar | Yes | Calendar API | OAuth | PWA | Per-user quotas **(verify)** | M | `.ics` import/export |
| 12 | Outlook Calendar | Yes | Microsoft Graph | OAuth (MSAL.js); free app registration in Microsoft Entra **(verify that a personal account can register without a paid subscription)** | PWA | Graph throttling | M | `.ics` export + Outlook's own import |
| 13 | Notion | Yes | Notion API | Internal integration token, page shared with integration | Hub (CORS likely blocks browser — **verify**) | ~3 requests/s average **(verify)** | M | Markdown export for manual import |
| 14 | Trello | Yes | Trello REST API | API key + user token | PWA/hub | Rate limits per key/token **(verify)** | L | — |
| 15 | Google Search / Chrome | Partly | Google's Programmable Search JSON API has a small free daily quota and Google has announced it is closing to new customers **(verify)** | API key | PWA/hub | Daily cap | M | Wikipedia/Wikidata APIs, DuckDuckGo results fetched by hub, self-hosted SearXNG; "open in Chrome" via links always works |
| 16 | YouTube | Yes | YouTube Data API v3 | API key (search), OAuth (account) | PWA | Daily unit quota (search is expensive) **(verify)** | M | Open `youtube.com/results?search_query=` link |
| 17 | GitHub | Yes | REST/GraphQL API | Fine-grained personal access token (stored encrypted) | PWA/hub | 5,000 req/h authenticated **(verify)** | L | `gh` CLI via hub |
| 18 | VS Code | Yes | `code` CLI (installed on this PC); optional extension later | None (local) | Hub (Windows) | Hub must run | L | — |
| 19 | Google Fit / Health Connect | Yes | Health Connect Jetpack API (Google Fit APIs deprecated) | Runtime health permissions | Android companion | Read limited to data apps wrote to Health Connect | M | Manual logging in PWA |
| 20 | Apple Health | No (direct) | HealthKit needs native iOS app | — | iOS only | Needs Mac + Xcode | H | Import Apple Health export file |
| 21 | Fitness trackers / smartwatches | Depends on device | Via Health Connect if the tracker's app syncs to it | — | Android | Tracker-specific | L (via HC) | Tracker's CSV export → import |
| 22 | Claude | No free API | Anthropic API is paid | API key | — | — | L | Hand-off: copy prompt + open claude.ai (user's Pro plan) — optional user-provided key support, never required |
| 23 | ChatGPT | No free API | OpenAI API is paid | API key | — | — | L | Same hand-off to chatgpt.com |
| 24 | Gemini | Yes | Gemini API free tier via Google AI Studio key | API key | PWA (browser calls appear supported — **verify CORS**), hub | Requests/minute & per-day caps; free-tier data may be used by Google to improve products **(verify terms)** — disclose to user | L | Other providers via router |
| 25 | Other open-source AI | Yes | Ollama (local, MIT), llama.cpp, WebLLM; hosted free tiers: Groq, OpenRouter `:free` models **(verify)** | None (local) / API key | Hub, PWA | Hardware (local); rate limits (hosted) | M | — |

## 6. Free hosting and storage

| Need | Choice | Free? | Limits |
|---|---|---|---|
| Host the PWA with HTTPS | GitHub Pages | Yes (public repo; private repo Pages needs paid plan **(verify)**) | Public repo means **source code is public** — no secrets are ever in the repo, so acceptable. Alternative: Cloudflare Pages (free, private repo OK) |
| Backend server | **None required.** Local hub on the user's PC | Yes | Only available when PC is on |
| Database | IndexedDB on each device | Yes | Browser may evict without persistent-storage grant |
| Cloud sync storage | User's own Google Drive app-data folder, end-to-end encrypted | Yes | 15 GB shared with Gmail/Photos |
| Domain | `<username>.github.io` | Yes | No custom domain |
| Push notifications | Android companion local notifications | Yes | Web Push sender would need an always-on server — deferred |

## 7. Not currently feasible (and closest alternative)

| Requirement | Why | Closest viable alternative |
|---|---|---|
| INT-020 direct Apple Health | Needs native iOS app + Mac | Apple Health export import |
| Fully automatic WhatsApp send | No personal API; unofficial automation breaks terms | Prefilled deep link; optional confirmed accessibility tap on Android (P2) |
| Free Claude / ChatGPT API | Not offered | Hand-off to websites; Gemini + open models via API |
| Background wake word in PWA | Browsers forbid background mic | Android companion foreground service; hub on PC |
| Large local models on this PC | 10 GB RAM, no GPU | Small models offline; cloud free tiers online |
| Native iOS / macOS testing | No Apple hardware | PWA on Safari; document pathway |
