# 01 — Complete Requirements Specification

| Field | Value |
|---|---|
| Project | Jarvis-inspired cross-platform AI personal & business assistant (working name: **Assistant**) |
| Version | 0.1 (Day 1 baseline) |
| Written | 27 Nov 2026 (Day 1 work; plan date was 23 Nov 2026) |
| Deadline | 10 Dec 2026 |
| Status of every requirement | **NOT STARTED** unless stated otherwise. Live status lives in `06-Feature-Traceability-Matrix.md`. |

> Name note: "Jarvis" is a Marvel/Disney character name. It is fine as inspiration, but the app's public name should be something else if you ever publish it. The display name is one value in `app/config/app-config.js`.

## 1. How to read this document

Every requirement has a unique ID: `MODULE-NNN`. IDs never get reused or renumbered; if a requirement is dropped, it stays listed with status `REMOVED (approved by owner on <date>)`.

**Priority**

| Code | Meaning |
|---|---|
| P0 | Foundation or core value. Must work by 10 Dec 2026. |
| P1 | Planned for delivery by 10 Dec 2026. |
| P2 | Planned; attempted by 10 Dec only if P0/P1 are done. Never silently dropped — carried forward. |

**Platform**

| Code | Meaning |
|---|---|
| PWA | Progressive Web App running in a browser (Android Chrome first, then Windows/macOS/iOS/iPadOS browsers) |
| AND | Native Android companion app (Kotlin) |
| HUB | Optional local "hub" program on the Windows PC (Node.js) — for local AI, desktop control, file access |
| IOS | Native iOS/iPadOS app (future) |
| MAC | macOS (via PWA + future hub port) |
| ALL | All of the above, as supported |

**Feasibility** (full reasoning in `02-Technical-Feasibility-Assessment.md`)

| Code | Meaning |
|---|---|
| FF | Fully feasible |
| FL | Feasible with limitations |
| NA | Requires native application |
| EA | Requires an external API (free tier exists unless noted) |
| HW | Depends on hardware |
| NF | Not currently feasible at zero budget / with current devices |

Codes combine, e.g. `FL+NA` = feasible with limitations, needs the native Android app.

---

## 2. Module VOI — Voice assistant (Section 3.A)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| VOI-001 | Natural voice conversation: speak a request, hear a spoken answer, continue the conversation with context | P0 | PWA, AND | AI-001, VOI-004, VOI-010 | 5 consecutive spoken turns on Android Chrome; each reply is spoken aloud and refers correctly to earlier turns | FL |
| VOI-002 | Hands-free interaction (no touch after start) where supported | P1 | AND, PWA(fg) | VOI-003, VOI-007 | With app open, user completes a 3-turn conversation without touching the screen | FL+NA |
| VOI-003 | Wake-word activation where technically possible | P2 | AND, HUB | VOI-016 | Saying the wake word activates listening within 1.5 s in a quiet room, ≥8 of 10 attempts; <1 false activation per hour of normal speech | FL+NA+HW |
| VOI-004 | Tap-to-talk button | P0 | PWA | — | Tapping the mic starts recognition; the transcript appears; tapping again stops | FF |
| VOI-005 | Headset / Bluetooth button activation where supported | P2 | AND | VOI-004 | Pressing a Bluetooth headset media button starts listening while the companion app runs | FL+NA |
| VOI-006 | Desktop shortcut activation | P1 | PWA(desktop), HUB | VOI-004 | A keyboard shortcut (default `Ctrl+Shift+Space` in-app; global shortcut via hub) starts listening | FL |
| VOI-007 | Speech interruption / barge-in: user can talk over the assistant to stop it | P1 | PWA, AND | VOI-010, VOI-008 | While assistant is speaking, a tap or detected speech stops playback within 500 ms and starts listening | FL |
| VOI-008 | Voice activity detection (VAD): detect start/end of user speech | P1 | PWA, AND | — | End of utterance detected automatically after ≤1.2 s of silence; no clipping of the first word in 9/10 tests | FL |
| VOI-009 | Adjustable voice speed and voice selection | P0 | PWA | VOI-010 | Settings show the device's available voices and a speed slider (0.5×–2×); changes apply to the next reply and persist after reload | FF |
| VOI-010 | Speech generation (text-to-speech) | P0 | PWA, AND | — | Assistant replies are spoken using on-device voices; works offline where the device has offline voices | FF |
| VOI-011 | Multilingual speech recognition | P1 | PWA, AND | VOI-004 | **Phase 1 (by 10 Dec):** recognition tested and results recorded for English and Hindi. **Phase 2 (deferred, see §17):** Urdu, Arabic, Punjabi. Roman Urdu handled as English-script input | FL+HW |
| VOI-012 | Multilingual speech generation (English, Urdu, Arabic, Hindi, Punjabi and others the device supports) | P1 | PWA, AND | VOI-010 | **Phase 1:** English and Hindi test sentences spoken by a matching voice. **Phase 2 (deferred, see §17):** Urdu, Arabic, Punjabi. For any language without a voice, the UI clearly reports "no voice installed for <language>" | FL+HW |
| VOI-013 | Automatic language detection and switching | P1 | PWA | VOI-011, AI-001 | Text replies come back in the language/script the user used (incl. Roman Urdu) in 9/10 tests; TTS voice switches to match | FL |
| VOI-014 | Privacy-conscious microphone controls (mic is off by default; one-tap mute; per-feature consent) | P0 | ALL | SEC-005 | Mic is never opened without a user action or an explicitly enabled hands-free mode; mute button always reachable | FF |
| VOI-015 | Visible microphone status indicator | P0 | ALL | VOI-014 | A clearly visible indicator shows Off / Listening / Processing / Speaking at all times when the mic is in use | FF |
| VOI-016 | Local (on-device) wake-word detection where practical | P2 | AND, HUB | VOI-003 | Wake-word audio is processed on the device; network monitor shows no audio sent before activation | FL+NA+HW |
| VOI-017 | No continuous cloud audio streaming by default | P0 | ALL | VOI-014 | Default settings never stream audio to a server while idle; any cloud speech recognition is used only after an explicit tap and is disclosed in Settings | FF |

## 3. Module AI — Intelligent AI engine (Section 3.B)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| AI-001 | Hybrid AI architecture: local and online models behind one interface | P0 | PWA, HUB | AI-003 | The same chat request can be answered by at least one local and one online provider by changing a setting only | FL+HW+EA |
| AI-002 | Open-source local models where hardware allows | P1 | HUB, PWA | AI-001 | A small open model (≈1–4B params, quantised) answers a prompt on the user's PC; measured speed recorded | FL+HW |
| AI-003 | Free online AI options where accessible (user's own free-tier keys) | P0 | PWA, HUB | SEC-006 | At least one free-tier online provider answers through the app using a key the user enters; no key is hardcoded | FL+EA |
| AI-004 | Intelligent model routing based on task (chat, code, summarise, translate, vision, offline) | P1 | PWA, HUB | AI-001 | Router chooses a provider per task type by rules; choice is shown in the UI; unit tests cover each rule | FF |
| AI-005 | Fallback models when a service is unavailable or over quota | P0 | PWA, HUB | AI-004 | Simulated provider failure (bad key / offline / 429) automatically retries with the next provider and tells the user | FF |
| AI-006 | General knowledge and conversation | P0 | PWA | AI-001 | Multi-turn chat with history works on Android and Windows | FL+EA |
| AI-007 | Research and analysis (multi-source answers with citations) | P1 | PWA, HUB | AI-001, INT-015, KNW-001 | Research request returns an answer citing ≥3 fetched sources with links | FL+EA |
| AI-008 | Writing and document assistance | P1 | PWA | AI-001, BIZ-007 | Draft / rewrite / proofread commands produce editable text that can be saved as a document | FL+EA |
| AI-009 | Coding, testing and debugging assistance | P1 | PWA, HUB | AI-001 | Code question answered with formatted code blocks; via hub, a provided test command can be run after approval | FL+EA |
| AI-010 | Summarisation and translation | P0 | PWA | AI-001 | Paste text → summary; translate between English/Urdu/Arabic/Hindi; output stored in history | FL+EA |
| AI-011 | Task planning and execution (hand-off to automation engine) | P1 | PWA | AUT-001 | "Plan my day"-type requests produce a structured plan that can be turned into tasks with one tap | FL |
| AI-012 | Memory and personalisation in AI answers | P1 | PWA | MEM-001 | With a saved preference ("I prefer short answers"), replies respect it; disabling memory removes the effect | FF |
| AI-013 | Offline operation for supported tasks | P1 | PWA, HUB | OFF-001 | With network off: app opens, notes/tasks/habits work, TTS works, local model answers if the hub or an in-browser model is available | FL+HW |
| AI-014 | No dependence on a single AI provider | P0 | ALL | AI-001 | ≥2 independent providers configured and switchable; removing one leaves the app functional | FF |

## 4. Module AUT — Autonomous task execution (Section 3.C)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| AUT-001 | Understand a request and break it into steps (plan) | P1 | PWA | AI-001 | Request "Remind me to call Ali tomorrow at 10 and add it to my calendar" becomes a visible numbered plan | FL |
| AUT-002 | Use only authorised tools (tool registry with permissions) | P0 | ALL | SEC-004 | Each tool declares its permissions; plan steps using a disabled tool are refused with an explanation | FF |
| AUT-003 | Execute multi-step tasks | P1 | PWA | AUT-001, AUT-002 | A 3-step plan executes step by step with live progress | FL |
| AUT-004 | Verify results after each step | P1 | PWA | AUT-003 | Each step's result is checked (e.g. task exists after creation); failed verification stops the plan | FL |
| AUT-005 | Report success or failure clearly | P0 | PWA | AUT-003 | Final report lists each step with ✔ / ✖ and the reason for any failure | FF |
| AUT-006 | Confirmation before sending important messages or emails | P0 | ALL | SEC-003 | No message/email leaves the device without a confirmation dialog showing recipient and full text | FF |
| AUT-007 | Confirmation before deleting files or data | P0 | ALL | SEC-003 | Deletion always shows what will be deleted and requires confirmation; tested on tasks, notes, files | FF |
| AUT-008 | Confirmation before payments — the assistant never completes payments itself | P0 | ALL | SEC-003 | No payment capability exists without explicit confirmation; payment links only open for the user to complete | FF |
| AUT-009 | Confirmation before sharing private information | P0 | ALL | SEC-003, MEM-007 | Any step that sends personal/health data to an outside service asks first, naming the data and destination | FF |
| AUT-010 | Confirmation before other sensitive or irreversible actions (calls, settings changes, posting) | P0 | ALL | SEC-003 | Every tool marked `sensitive: true` triggers confirmation; unit test enforces this | FF |
| AUT-011 | Safe stop and undo where possible | P1 | PWA | AUT-003 | User can cancel a running plan; reversible steps (e.g. task created) can be undone | FL |

## 5. Module DEV — Device control (Section 3.D)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| DEV-001 | Open applications | P1 | AND, HUB, PWA(links) | AUT-002 | "Open YouTube" opens the app on Android (companion) / via link (PWA); "open VS Code" works on Windows via hub | FL+NA |
| DEV-002 | Control applications (in-app actions) | P2 | AND, HUB | DEV-001 | At least one in-app action (e.g. play/pause media) works on Android via media session or accessibility | FL+NA |
| DEV-003 | Manage contacts (read, search, add) | P1 | AND, PWA(picker) | SEC-004 | Search a contact by name; Android companion can add a contact after confirmation; PWA uses Contact Picker where available | FL+NA |
| DEV-004 | Make phone calls where permitted | P1 | AND, PWA(tel:) | DEV-003, AUT-010 | "Call <contact>" shows confirmation, then dials (companion) or opens dialer (PWA) | FL+NA |
| DEV-005 | Send SMS where permitted | P1 | AND, PWA(sms:) | DEV-003, AUT-006 | SMS composed, confirmed, then sent (companion, sideloaded) or opened prefilled in Messages (PWA) | FL+NA |
| DEV-006 | Send WhatsApp messages where permitted | P1 | AND, PWA | INT-001, AUT-006 | Message opened prefilled in WhatsApp to the right contact; user taps Send (fully automatic send is not offered — see feasibility) | FL |
| DEV-007 | Read authorised notifications | P2 | AND | SEC-004 | With Notification Access granted, assistant reads out the latest notifications from apps the user selected | FL+NA |
| DEV-008 | Control Wi-Fi, Bluetooth and volume where permitted | P2 | AND, HUB | SEC-004 | Volume set by voice; Wi-Fi/Bluetooth: opens the system panel (Android 10+ blocks direct toggles) | FL+NA |
| DEV-009 | Manage files and folders | P1 | PWA, HUB, AND | SEC-004, AUT-007 | Open/save/rename files through the File System Access API (desktop) or hub; deletion requires confirmation | FL |
| DEV-010 | Screenshots | P2 | HUB, AND | VIS-001 | Hub captures the Windows screen on command; Android uses screen-capture permission (MediaProjection) | FL+NA |
| DEV-011 | Desktop tasks and control of supported desktop applications | P2 | HUB | AUT-002 | Hub runs an approved allow-listed action (open app, open folder, run script) with confirmation | FL |
| DEV-012 | Browser and website automation | P2 | HUB | AUT-002 | Hub drives a browser (Playwright) to open a page and extract text; form submission requires confirmation | FL |
| DEV-013 | Platform restrictions documented separately for Android, iOS, PWA, desktop | P0 | docs | — | `02-Technical-Feasibility-Assessment.md` §3 has one section per platform | FF |

## 6. Module BIZ — Business and productivity (Section 3.E)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| BIZ-001 | Email management (read, summarise, draft, send with confirmation) | P1 | PWA | INT-002, AUT-006 | Latest 10 Gmail messages listed and summarised; a reply drafted and sent after confirmation | FL+EA |
| BIZ-002 | Calendar and meeting management | P1 | PWA | INT-011, INT-012 | Upcoming events listed; event created by voice after confirmation | FL+EA |
| BIZ-003 | Reminders and recurring tasks | P0 | PWA, AND | NOT-001 | Create one-off and recurring (daily/weekly/monthly) reminders; reminder fires a notification at the right time | FL |
| BIZ-004 | Daily planning | P1 | PWA | BIZ-003, AI-011 | "Plan my day" builds a schedule from tasks + calendar | FL |
| BIZ-005 | Business task management (projects, tasks, status, due dates, tags) | P0 | PWA | DATA-001 | CRUD tasks with status/due/tag; data persists offline | FF |
| BIZ-006 | Project tracking (progress %, milestones) | P1 | PWA | BIZ-005 | Project view shows progress based on task completion | FF |
| BIZ-007 | Word document creation and editing (.docx) | P1 | PWA | — | Create a .docx from assistant output; open an existing .docx and extract text | FL |
| BIZ-008 | PDF creation and reading | P1 | PWA | — | Export notes as PDF; extract text from a PDF for summarising | FL |
| BIZ-009 | Excel / spreadsheet operations (.xlsx, .csv) | P1 | PWA | — | Read an .xlsx, answer a question about it, export a table to .xlsx | FL |
| BIZ-010 | Google Docs and Google Sheets support | P2 | PWA | INT-008, INT-009 | Create a Google Doc and append rows to a Google Sheet via official API | FL+EA |
| BIZ-011 | File management (find, organise, export) | P1 | PWA, HUB | DEV-009 | Search the in-app file library; export/import files | FL |
| BIZ-012 | Website form filling | P2 | HUB | DEV-012, AUT-006 | Hub fills a test form with known data and stops for user confirmation before submit | FL |
| BIZ-013 | Browser research and online tasks | P1 | PWA, HUB | AI-007 | Covered by AI-007 + DEV-012 | FL+EA |
| BIZ-014 | Code creation and debugging | P1 | PWA, HUB | AI-009, INT-018 | Covered by AI-009 + VS Code integration | FL+EA |
| BIZ-015 | PowerPoint presentation creation (.pptx) | P2 | PWA | INT-007 | Generate a 5-slide .pptx from an outline | FL |

## 7. Module PDV — Personal development (Section 3.F)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| PDV-001 | Goals and habit tracking (streaks, check-ins) | P0 | PWA | DATA-001 | Create a habit, check in daily, streak count correct across days (unit tested) | FF |
| PDV-002 | Learning plans | P1 | PWA | AI-011 | Generate a learning plan for a topic and save it as tasks with dates | FL |
| PDV-003 | Vocabulary and knowledge notebook | P1 | PWA | KNW-001 | Save a word with meaning/example; review list; search works offline | FF |
| PDV-004 | Reading and book summaries | P1 | PWA | AI-010, KNW-001 | Book list with status; summary generated or written and saved | FL |
| PDV-005 | English and communication improvement (corrections, practice) | P1 | PWA | AI-001, VOI-001 | Speak/type a sentence → corrected version + explanation; mistakes saved for review | FL+EA |
| PDV-006 | Time management (focus timer, time blocks) | P1 | PWA | NOT-001 | Focus timer runs, logs sessions, notifies at end | FF |
| PDV-007 | Productivity tracking | P1 | PWA | BIZ-005, PDV-006 | Weekly stats: tasks done, focus minutes, habits kept | FF |
| PDV-008 | Progress reports and reflections | P1 | PWA | PDV-007 | Weekly report generated; user can write a reflection; both saved | FF |

## 8. Module HLT — Health and wellness (Section 3.G)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| HLT-001 | Steps and activity tracking | P1 | AND | INT-019 | Today's step count read from Health Connect and shown in the app | FL+NA |
| HLT-002 | Exercise and fitness goals | P1 | PWA | HLT-001 | Set a weekly exercise goal; progress shown from manual logs and/or Health Connect | FF |
| HLT-003 | Sleep tracking | P2 | AND, PWA | INT-019 | Sleep sessions read from Health Connect, or logged manually | FL+NA |
| HLT-004 | Water intake | P0 | PWA | DATA-001 | Log water with one tap / voice; daily total and goal | FF |
| HLT-005 | Nutrition and weight tracking | P1 | PWA | DATA-001 | Log meals (free text) and weight; weight trend chart | FF |
| HLT-006 | Health reminders | P1 | PWA, AND | NOT-001 | Water/stretch/medicine reminders at user-chosen times, respecting quiet hours | FL |
| HLT-007 | Health data trends | P1 | PWA | HLT-004, HLT-005 | 7/30-day charts for water, weight, steps, sleep | FF |
| HLT-008 | Voice-based health logs | P1 | PWA | VOI-004, AI-001 | "I drank two glasses of water" logs 2 glasses after confirmation of the parsed value | FL |
| HLT-009 | Supported health integrations (Health Connect, Apple Health, wearables) | P2 | AND, IOS | INT-019..021 | See INT-019, INT-020, INT-021 | FL+NA |
| HLT-010 | No medical diagnosis claims; health disclaimer | P0 | ALL | — | AI prompts for health topics include a no-diagnosis instruction; UI shows disclaimer; test prompt asking for diagnosis returns advice to see a professional | FF |

## 9. Module MEM — Memory and personalisation (Section 3.H)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| MEM-001 | Remember authorised preferences and interactions (opt-in) | P0 | PWA | DATA-001, SEC-001 | User can save a memory ("remember that…"); assistant asks before saving inferred memories | FF |
| MEM-002 | Recall past tasks and conversations | P1 | PWA | KNW-002 | Search finds a past conversation by keyword; assistant can cite it | FF |
| MEM-003 | Maintain project context | P1 | PWA | BIZ-006 | Selecting a project adds its notes/tasks to the AI context | FF |
| MEM-004 | Learn user routines and patterns (on-device analysis) | P2 | PWA | PDV-007 | After 7 days of data, assistant shows detected patterns (e.g. usual wake time) and the evidence | FL |
| MEM-005 | Suggest useful automations | P2 | PWA | MEM-004, SKL-002 | At least one suggestion offered from detected pattern; user accepts/declines | FL |
| MEM-006 | Inspect, edit and delete stored data | P0 | PWA | SEC-008 | "My Data" screen lists every memory; edit and delete work; deletion verified in storage | FF |
| MEM-007 | Separate personal, business and health data (data domains) | P0 | PWA | DATA-001 | Every record carries a domain; AI context and sharing rules can include/exclude a domain | FF |

## 10. Module PRO — Proactive assistance (Section 3.I)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| PRO-001 | Morning briefing | P1 | PWA, AND | BIZ-002, BIZ-005, NOT-001 | At a chosen time, a notification opens a briefing (today's tasks, events, habits); can be read aloud | FL |
| PRO-002 | Evening briefing / review | P1 | PWA, AND | PDV-007 | Evening summary of completed/open tasks and prompt for reflection | FL |
| PRO-003 | Meeting and deadline alerts | P1 | PWA, AND | BIZ-002, NOT-001 | Alert N minutes before event/deadline | FL |
| PRO-004 | Overdue task follow-ups | P1 | PWA | BIZ-005 | Overdue tasks surfaced once a day with snooze/reschedule actions | FL |
| PRO-005 | Business progress updates | P2 | PWA | BIZ-006 | Weekly project progress summary | FF |
| PRO-006 | Health, habit and learning reminders/suggestions | P1 | PWA | HLT-006, PDV-001, PDV-002 | Reminders fire; one learning suggestion per day max by default | FL |
| PRO-007 | User-controlled quiet hours and notification frequency | P0 | ALL | NOT-001 | No proactive notification fires during quiet hours (unit tested); frequency setting respected | FF |

## 11. Module SYN — Cross-device continuity (Section 3.J)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| SYN-001 | Synchronise authorised conversations, memories, tasks, settings across devices | P1 | ALL | DATA-001, SEC-002, INT-010 | Task created on phone appears on PC within 1 minute of both being online | FL+EA |
| SYN-002 | Offline changes, synchronised when online, with conflict handling | P1 | ALL | SYN-001 | Edit on two offline devices, reconnect: no data lost; conflict rule documented and tested | FL |
| SYN-003 | Encrypted backups | P0 | PWA | SEC-002 | Export creates an encrypted backup file; restore on another device with passphrase works | FF |
| SYN-004 | User-controlled data export (readable format) | P0 | PWA | DATA-001 | Export all data to JSON (unencrypted, with warning) | FF |
| SYN-005 | User-controlled data deletion (per item, per domain, everything) | P0 | PWA | SEC-008 | "Delete everything" wipes local DB, caches and keys after confirmation; verified empty | FF |

## 12. Modules VIS / SKL / KNW — Three additional capabilities (Section 3.K)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| VIS-001 | Understand screenshots, images and documents | P1 | PWA | AI-004 (vision route) | Upload an image → description/answer from a vision-capable model | FL+EA |
| VIS-002 | Camera input where available | P1 | PWA | VIS-001 | Take a photo from inside the app (camera permission) and ask about it | FF |
| VIS-003 | Explain visual information (charts, documents, text in images / OCR) | P1 | PWA | VIS-001 | Photo of printed text → extracted text (local OCR fallback when offline) | FL |
| VIS-004 | Help with on-screen errors (screenshot of an error → explanation and fix steps) | P1 | PWA, HUB | VIS-001, DEV-010 | Screenshot of a sample error produces a correct explanation | FL+EA |
| SKL-001 | Create reusable assistant skills (named, saved instructions + tools) | P1 | PWA | AUT-002 | Create skill "Weekly report" and run it later by name | FL |
| SKL-002 | Build multi-step workflows from natural language | P1 | PWA | AUT-001, SKL-001 | Natural-language description → editable workflow steps → saved → runs | FL |
| SKL-003 | Triggers for workflows (time-based, manual; event-based on Android) | P2 | PWA, AND | SKL-002, NOT-001 | A workflow runs at a scheduled time | FL |
| SKL-004 | Permissions and confirmation for sensitive workflow steps | P0 | ALL | AUT-010 | Saved workflows still ask for confirmation at sensitive steps; cannot be disabled for payments/deletion | FF |
| KNW-001 | Searchable knowledge library (notes, research, documents, summaries) | P0 | PWA | DATA-001 | Save note/document; full-text search returns it offline | FF |
| KNW-002 | Save research results with sources | P1 | PWA | AI-007 | Research answer saved with its sources and date | FF |
| KNW-003 | Connect related topics (tags, links, related items) | P1 | PWA | KNW-001 | Items show related items by shared tags/keywords (and embeddings when available) | FL |
| KNW-004 | Retrieve previously collected information in AI answers (RAG) | P1 | PWA | KNW-001, AI-001 | Asking about a saved note's topic returns an answer citing that note | FL |

## 13. Module INT — Required application integrations (Section 4)

All integration details (free option, API, auth, platforms, quotas, complexity, alternative) are in `02-Technical-Feasibility-Assessment.md` §5. **No integration is claimed to work until tested.**

| ID | Integration | Pri | Platform | Depends on | Acceptance criteria (minimum useful) | Feas. |
|---|---|---|---|---|---|---|
| INT-001 | WhatsApp | P1 | PWA, AND | AUT-006 | Prefilled message opens in WhatsApp for the chosen number; user sends | FL |
| INT-002 | Gmail | P1 | PWA | SEC-006 | OAuth sign-in; list, read, draft, send (with confirmation) | FL+EA |
| INT-003 | Google Messages / SMS | P1 | AND, PWA | DEV-005 | See DEV-005 | FL+NA |
| INT-004 | Telegram | P2 | PWA, HUB | SEC-006 | User's own bot sends a message/notification to the user | FL+EA |
| INT-005 | Microsoft Word | P1 | PWA | BIZ-007 | .docx created/read locally (no Microsoft account required) | FL |
| INT-006 | Microsoft Excel | P1 | PWA | BIZ-009 | .xlsx created/read locally | FL |
| INT-007 | Microsoft PowerPoint | P2 | PWA | BIZ-015 | .pptx created locally | FL |
| INT-008 | Google Docs | P2 | PWA | SEC-006 | Create a doc with content via Docs API | FL+EA |
| INT-009 | Google Sheets | P2 | PWA | SEC-006 | Read a range and append a row via Sheets API | FL+EA |
| INT-010 | Google Drive | P1 | PWA | SEC-006 | Upload/download a file; app-private folder used for encrypted sync | FL+EA |
| INT-011 | Google Calendar | P1 | PWA | SEC-006 | List and create events | FL+EA |
| INT-012 | Microsoft Outlook Calendar | P2 | PWA | SEC-006 | List and create events via Microsoft Graph; fallback: .ics import/export | FL+EA |
| INT-013 | Notion | P2 | PWA, HUB | SEC-006 | Create a page in a shared Notion database with user's integration token | FL+EA |
| INT-014 | Trello | P2 | PWA | SEC-006 | List boards; create a card | FL+EA |
| INT-015 | Google Search / Chrome | P1 | PWA, HUB | — | Web search results returned for research (free search source); open result in Chrome | FL+EA |
| INT-016 | YouTube | P2 | PWA | SEC-006 | Search videos; open video; summarise transcript where available | FL+EA |
| INT-017 | GitHub | P2 | PWA, HUB | SEC-006 | List repos/issues; create an issue after confirmation | FL+EA |
| INT-018 | VS Code | P2 | HUB | DEV-011 | Hub opens a folder/file in VS Code by command | FL |
| INT-019 | Google Fit / Health Connect | P1 | AND | — | Steps and sleep read from Health Connect (Google Fit APIs are deprecated — Health Connect is the replacement) | FL+NA |
| INT-020 | Apple Health | P2 | IOS | IOS app | Not buildable now (needs a Mac and native iOS app); manual import of Apple Health export file offered instead | NF (direct) / FL (import) |
| INT-021 | Fitness trackers / smartwatches | P2 | AND | INT-019 | Data from any wearable that writes to Health Connect appears via INT-019 | FL+NA+HW |
| INT-022 | Claude | P2 | PWA | — | No free API: "Send to Claude" copies prompt and opens claude.ai for the user; optional paid key support never required | FL |
| INT-023 | ChatGPT | P2 | PWA | — | No free API: same hand-off approach as INT-022 | FL |
| INT-024 | Gemini | P0 | PWA | SEC-006 | Gemini API free tier answers chat requests with the user's own key | FL+EA |
| INT-025 | Other open-source AI models | P0 | HUB, PWA | AI-002 | Ollama (local) and/or free hosted open-model providers answer chat requests | FL+HW+EA |

## 14. Module SEC — Privacy, security and reliability (Section 5)

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| SEC-001 | Local-first data storage | P0 | ALL | DATA-001 | All user data stored on device by default; app fully usable without any account | FF |
| SEC-002 | Encryption of sensitive information (at rest and in sync/backups) | P0 | ALL | — | API keys, health and memory records encrypted with AES-GCM; key derived from user passphrase | FF |
| SEC-003 | Confirmation framework for sensitive actions | P0 | ALL | — | Central `confirm()` gate used by every sensitive tool; unit tests prove no bypass | FF |
| SEC-004 | Permission management (per tool, per integration, per data domain) | P0 | ALL | — | Permissions screen lists and toggles every permission; revocation takes effect immediately | FF |
| SEC-005 | Secure authentication (app lock) | P1 | PWA | SEC-002 | App lock with passphrase and optional device biometric (WebAuthn) | FL |
| SEC-006 | Secure storage of third-party credentials (OAuth tokens, API keys) — never hardcoded, never in Git | P0 | ALL | SEC-002 | Secrets only in encrypted local storage or untracked `.env`; Git scan finds no secrets | FF |
| SEC-007 | Activity and error logs (local, viewable, exportable) | P0 | ALL | DATA-001 | Every tool action and error is logged with time; log viewer in app | FF |
| SEC-008 | Data export and deletion | P0 | ALL | SYN-004, SYN-005 | See SYN-004/005 | FF |
| SEC-009 | Secure backups | P0 | ALL | SYN-003 | See SYN-003 | FF |
| SEC-010 | Minimal external data sharing (send only what a request needs; show what is sent) | P0 | ALL | AI-001 | AI requests include only selected context; "what was sent" visible per request | FF |
| SEC-011 | Protection against unauthorised automation (prompt-injection defence, allow-lists, rate limits) | P0 | ALL | AUT-002 | Text from web pages/emails cannot trigger tools without user confirmation (test with injected instruction) | FL |
| SEC-012 | Safe recovery after errors (crash-safe writes, plan resumption, backup restore) | P1 | ALL | DATA-001 | Killing the app mid-write leaves DB consistent; restore from backup tested | FF |
| SEC-013 | Reliable synchronisation (idempotent, retry, no data loss) | P1 | ALL | SYN-001 | Sync interrupted mid-way, retried: final state correct | FL |

## 15. Cross-cutting foundation modules

| ID | Requirement | Pri | Platform | Depends on | Acceptance criteria | Feas. |
|---|---|---|---|---|---|---|
| PLT-001 | Installable PWA (manifest, service worker, HTTPS) on Android Chrome | P0 | PWA | — | "Install app" available; app opens full-screen from home screen | FF |
| PLT-002 | Responsive UI for phone, tablet, desktop | P0 | PWA | — | Layout usable at 360px, 768px, 1280px widths | FF |
| PLT-003 | Native Android companion app for capabilities browsers cannot provide | P1 | AND | — | Debug APK installs on the user's phone and talks to the PWA/hub | FL |
| PLT-004 | Windows support (PWA + optional local hub) | P0 | PWA, HUB | — | PWA installs in Chrome/Edge on Windows; hub starts with one command | FF |
| PLT-005 | iPhone / iPad support (PWA in Safari) | P2 | PWA | PLT-001 | PWA usable in Safari; limitations listed | FL |
| PLT-006 | macOS support (PWA) | P2 | PWA | PLT-001 | PWA usable in Chrome/Safari on macOS (untestable without a Mac — marked BLOCKED until a Mac is available) | FL |
| PLT-007 | Native iOS app pathway documented | P2 | docs | — | `03-System-Architecture.md` describes the iOS pathway and its costs | FF |
| OFF-001 | Offline app shell and offline data | P0 | PWA | PLT-001 | With network off, app loads and shows local data | FF |
| DATA-001 | Local database layer (IndexedDB) with schema versioning and migrations | P0 | PWA | — | Records persist across reloads; migration test from v1→v2 passes | FF |
| NOT-001 | Notification and scheduling system | P0 | PWA, AND | — | In-app scheduler fires reminders when app open; push/alarms for app closed via companion or Web Push (limitations documented) | FL |
| UX-001 | No fake features: unavailable features shown as "Not available yet" with reason | P0 | ALL | — | UI review: every visible control performs a real action or is labelled unavailable | FF |
| GOV-001 | Zero-cost: no paid dependency is mandatory | P0 | ALL | — | Stack review shows every required component free; paid options optional only | FF |
| GOV-002 | Documentation, version control and backups maintained | P0 | ALL | — | Git commits each working day; docs updated; progress tracker updated daily | FF |

## 16. Requirement count

| Module | Count |
|---|---|
| VOI | 17 |
| AI | 14 |
| AUT | 11 |
| DEV | 13 |
| BIZ | 15 |
| PDV | 8 |
| HLT | 10 |
| MEM | 7 |
| PRO | 7 |
| SYN | 5 |
| VIS / SKL / KNW | 4 / 4 / 4 |
| INT | 25 |
| SEC | 13 |
| Foundation (PLT, OFF, DATA, NOT, UX, GOV) | 7 + 1 + 1 + 1 + 1 + 2 |
| **Total** | **170** |

## 17. Change log (owner-approved scope changes)

| Date | Change | Requirements | Approved by |
|---|---|---|---|
| 27 Nov 2026 | Spoken languages split into phases. Phase 1 (by 10 Dec): English and Hindi. Phase 2 (after the deadline, not dropped): Urdu, Arabic, Punjabi speech recognition and spoken replies. Reason: the PC has no Urdu, Arabic or Punjabi voices (doc 02 §4.1). Typed chat in any language, including Roman Urdu, stays in Phase 1 because it needs no voice | VOI-011, VOI-012, VOI-013 | Owner, in chat: "English and Hindi are fine for now, we can add more languages later." |

The automated test `tests/docs.test.mjs` checks that every ID in this document appears in the traceability matrix, so no requirement can be lost silently.
