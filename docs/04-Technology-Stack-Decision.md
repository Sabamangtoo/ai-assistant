# 04 — Technology Stack Decision

Version 0.1 · 27 Nov 2026 · Every selected component is free. "Installed?" refers to the Windows PC inspected on Day 1.

## 1. Development environment found (Day 1 inspection, actually run)

| Item | Result |
|---|---|
| OS | Windows 10 Pro 64-bit, build 19045 |
| CPU / RAM / GPU | Intel i5-4570T (2 cores, 4 threads) · ~10 GB RAM · Intel HD 4600 |
| Free disk | C: ~26 GB · D: ~29 GB |
| Git | 2.56.1 (portable install) — **global user.name/email not set** |
| Node.js / npm | v26.13.1 / 11.20.0 |
| Python | 3.13.9 |
| Java | 1.8.0_231 runtime only (no JDK `javac`) — too old for Android builds (needs JDK 17) |
| VS Code | Installed (`code` command available) |
| Android SDK / adb / Android Studio | **Not installed** |
| Ollama / Docker | Not installed |
| WSL | Command present, no Linux distribution installed |
| GitHub CLI (`gh`) | Not installed |
| Android phone | realme RMX2101, Android 11, Snapdragon 460, 6 GB RAM, ~6 GB free of 128 GB (details and impact in doc 02 §4.2) |
| WebGPU (PC, owner's Chrome) | API present, **no usable GPU adapter** → WebLLM rejected for this PC |

## 2. Decisions

### 2.1 PWA frontend framework

| Option | Open source | Cost | Build step | Fit |
|---|---|---|---|---|
| **Plain ES modules + Web Components** ✅ | Web standard | Free | None | Zero dependencies, runs directly in every modern browser, easiest for a beginner to read, nothing to update or break |
| React + Vite | MIT | Free | Yes | Large ecosystem, but adds ~hundreds of packages and JSX/build concepts to learn |
| Svelte/SvelteKit | MIT | Free | Yes | Small output, but compiler + toolchain |
| Vue | MIT | Free | Optional | Good, but still a framework to learn |
| Lit | BSD-3 | Free | No | Nice Web Components helper — may adopt later if components get complex (one small dependency) |

**Why:** the hard parts of this product are integrations, voice and automation — not UI rendering. A no-build app keeps the toolchain tiny on an older PC, is trivially deployable to GitHub Pages, and can adopt Vite/Lit later without rewriting (they consume the same ES modules). **Limitation:** no JSX/type checking out of the box → we use JSDoc comments and can enable TypeScript's checker (`tsc --checkJs`) later as a dev-only tool.

### 2.2 Language
JavaScript (ES2022) everywhere (PWA, hub, tests); Kotlin for Android native plugins. One main language for a beginner.

### 2.3 Local dev server and tests

| Need | Choice | Why | Alternative rejected |
|---|---|---|---|
| Dev server | Own 60-line Node script (`scripts/serve.mjs`) using built-in `http` | No dependency, binds to localhost only, correct MIME types for service worker/manifest | `http-server`, `vite` — extra installs for no gain today |
| Unit tests | Node built-in `node:test` + `node:assert` | Built into Node 26, no install | Jest/Vitest — dependencies |
| Browser/e2e tests | Playwright (Apache-2.0) — **from Day 2** | Real Chrome automation incl. Android emulation | Cypress (heavier) |
| Day 1 browser verification | Claude's built-in browser pane against the local server | Real Chromium | — |

### 2.4 Data, crypto, search

| Need | Choice | License / cost | Runs locally | Android / Windows | Limitation |
|---|---|---|---|---|---|
| Local database | IndexedDB (browser built-in) with small own wrapper | Free | Yes | Both | Can be evicted without `storage.persist()`; consider Dexie (Apache-2.0) if wrapper grows |
| Encryption | WebCrypto (AES-GCM, PBKDF2) | Built-in | Yes | Both | Needs HTTPS/localhost |
| Full-text search | Own index, or MiniSearch (MIT, ~7 kB) | Free | Yes | Both | Embeddings need a model |

### 2.5 AI

| Need | Choice | Open source | Payment | Local | Limitation |
|---|---|---|---|---|---|
| Online model (primary) | Google Gemini API free tier | No (service) | Free tier, user's own key | No | Rate limits; free-tier data-use terms must be shown to the user |
| Online model (fallback) | Groq free tier, OpenRouter `:free` models | Models often open | Free tiers **(verify)** | No | Rate limits; availability changes |
| Local runtime (PC) | **Ollama** (MIT) | Yes | Free | Yes | Slow on this CPU; small models only |
| In-browser model | WebLLM (Apache-2.0) | Yes | Free | Yes | Needs WebGPU — likely unavailable on this PC; phone to be checked |
| Claude / ChatGPT | Hand-off to their websites | — | API is paid → not used by default | — | No automation of their websites |
| Rejected | LM Studio | Closed source (free) | — | — | Not open source |

### 2.6 Voice

| Need | Choice | Notes |
|---|---|---|
| TTS | `speechSynthesis` (built-in) | Offline voices depend on the device (Android: Google TTS voice packs) |
| STT online | Chrome `SpeechRecognition` | Sends audio to Google while active — disclosed; tap-only |
| STT offline | Vosk (Apache-2.0) in companion/hub; whisper.cpp (MIT) in hub | Small models for Urdu/Hindi/Arabic availability to be checked |
| Wake word | openWakeWord (Apache-2.0) | Hub/companion only |
| VAD | Web Audio energy VAD; Silero VAD (MIT) in companion | — |

### 2.7 Android companion

| Option | Open source | Cost | Fit |
|---|---|---|---|
| **Capacitor + Kotlin plugins** ✅ | MIT | Free | Reuses the PWA UI; native plugins only where needed |
| Fully native Kotlin app | — | Free | Duplicates the whole UI |
| Trusted Web Activity (TWA) | — | Free | Only wraps the site — no native APIs (SMS, Health Connect) |
| Flutter / React Native | BSD / MIT | Free | Would mean rewriting the UI |

Requires (Day 8): Android Studio (free), JDK 17 (bundled with Android Studio), ~8 GB disk. Distribution: sideloaded APK (no Play Store fee).

### 2.8 Hub, automation, documents

| Need | Choice | License |
|---|---|---|
| Hub server | Node.js built-in `http` | MIT (Node) |
| Browser automation | Playwright | Apache-2.0 |
| .docx / .xlsx / .pptx / PDF | `docx` (MIT), SheetJS CE (Apache-2.0), `pptxgenjs` (MIT), `pdf-lib` (MIT), `pdf.js` (Apache-2.0) | Loaded only when used; vendored locally (no CDN tracking) |
| OCR | Tesseract.js | Apache-2.0 |

### 2.9 Hosting, sync, version control

| Need | Choice | Cost | Limitation |
|---|---|---|---|
| HTTPS hosting of PWA | GitHub Pages | Free | Public repo (no secrets in it — enforced); alternative Cloudflare Pages |
| Sync storage | User's Google Drive `appDataFolder`, end-to-end encrypted | Free | Needs Google sign-in |
| Version control | Git (installed) + GitHub (free account) | Free | — |

## 3. Dependency register

Every dependency must be recorded here with license and reason before it is added.

| Added | Package | Version | Type | License | Reason | Ships in the app? |
|---|---|---|---|---|---|---|
| Day 1 | — | — | — | — | Zero dependencies | — |
| Day 2 (28 Nov) | `fake-indexeddb` | 6.2.8 (exact) | dev / test only | Apache-2.0 | Runs the real database code in Node tests (Node has no IndexedDB). Has no sub-dependencies | **No** |

The app itself still has **zero runtime dependencies**.
