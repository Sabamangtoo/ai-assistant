# 05 — Development Roadmap

Version 0.1 · 27 Nov 2026

## 1. Timeline reality check

- The plan said Day 1 = 23 Nov 2026. Day 1 work was actually done on **27 Nov 2026**, so **14 working days remain** (27 Nov – 10 Dec inclusive).
- 170 requirements in 14 days is very ambitious for one beginner with an AI assistant. The plan below front-loads P0 (foundation, safety, core value) so that whatever happens, the product works and is safe on 10 Dec. P2 items are scheduled but most likely to be **CARRIED FORWARD** — they will never be dropped silently.
- Days that need the owner's manual action are marked 🙋.

## 2. Day-by-day plan

| Day | Date | Focus | Main requirement IDs | Acceptance at end of day |
|---|---|---|---|---|
| 1 | 27 Nov | Docs, environment, project foundation, PWA shell, Capability Check | DEV-013, PLT-001 (local), PLT-002, OFF-001 (shell), UX-001, GOV-001/002 | All 9 docs; app runs on localhost; tests pass; git commit |
| 2 | 28 Nov | Data layer, crypto, settings, activity log, permission manager, confirmation gate; deploy to GitHub Pages 🙋; open on phone 🙋 | DATA-001, SEC-001..007, PLT-001 | Records persist; encrypted fields verified; gate unit tests; PWA installed on phone |
| 3 | 29 Nov | AI router + Gemini adapter + fallback + chat UI; install Ollama 🙋 and benchmark | AI-001..006, 008, 009, 010, 013, 014, INT-024, INT-025, SEC-010 | Chat works on phone with Gemini; forced failure falls back; Ollama speed measured |
| 4 | 30 Nov | Voice engine: tap-to-talk, TTS, voice/speed, mic status, VAD, barge-in, language tests | VOI-001, 004, 007..015, 017 | 5-turn voice conversation on phone; English + Hindi test table filled (Urdu/Arabic/Punjabi = Phase 2, doc 01 §17) |
| 5 | 1 Dec | Tasks, projects, reminders, scheduler, quiet hours; habits; water | BIZ-003..006, PDV-001, HLT-004, PRO-007, NOT-001 | CRUD + reminders fire while open; streak tests pass |
| 6 | 2 Dec | Memory, knowledge library, search, My Data, export, encrypted backup, delete-all | MEM-001..003, 006, 007, AI-012, KNW-001..004, SYN-003..005, SEC-008, 009, 012 | Backup restored on second browser; delete-all verified |
| 7 | 3 Dec | Automation engine: planner, executor, verifier, skills, workflows, injection defence | AUT-001..011, SKL-001, 002, 004, SEC-011, AI-011 | 3-step plan runs with confirmations; injection test passes |
| 8 | 4 Dec | Android: install Android Studio 🙋, Capacitor shell, alarms/notifications, app launcher | PLT-003, NOT-001, DEV-001, BIZ-003 | Debug APK on phone; reminder fires with app closed |
| 9 | 5 Dec | Android plugins: SMS, calls, contacts, WhatsApp intent, Health Connect, volume/settings panel | DEV-003..006, 008, INT-001, 003, 019, 021, HLT-001, 003 | Each plugin tested on the real phone |
| 10 | 6 Dec | Google OAuth: Gmail, Calendar, Drive + encrypted sync | INT-002, 010, 011, BIZ-001, 002, SYN-001, 002, SEC-013 | Email list/send-with-confirm; event create; task syncs phone↔PC |
| 11 | 7 Dec | Documents (docx/xlsx/pdf/pptx), vision + OCR, research via hub | BIZ-007..009, 011, 013, 015, INT-005..007, VIS-001..004, AI-007, INT-015 | Files open in Office; OCR offline; research with 3 citations |
| 12 | 8 Dec | Hub: desktop actions, VS Code, screenshots, Playwright; Telegram, GitHub, Trello, Notion, YouTube, Docs, Sheets, Outlook | DEV-009..012, INT-004, 008, 009, 012..014, 016..018, BIZ-010, 012, 014, VOI-006 | Each integration's minimum acceptance test passes or is marked BLOCKED with reason |
| 13 | 9 Dec | Proactive briefings, personal development, health trends, wake word & headset button, routines | PRO-001..006, PDV-002..008, HLT-002, 005..010, MEM-004, 005, VOI-002, 003, 005, 016, SKL-003, DEV-002, 007, 010 | Briefing fires; charts correct; wake-word test results recorded |
| 14 | 10 Dec | Full regression, security review, iOS/Safari check, docs, release tag | PLT-004..007, INT-020 (import), INT-022, 023, all | Test report; release v1.0 tagged; carry-forward list |

## 3. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Free AI tier limits or policy change | Chat unavailable | Multiple providers + local fallback (AI-005) |
| Slow PC for Android Studio + local AI | Days 8–9 slip | Close other apps; build on Day 8 night; reduce emulator use (test on real phone) |
| Phone manufacturer kills background services | Reminders/wake word unreliable | Battery-optimisation exemption guide; exact alarms |
| Google OAuth testing-mode token expiry | Re-login weekly | Documented; acceptable for personal use |
| Scope vs time | P2 items not done | Explicit carry-forward, never silent |
