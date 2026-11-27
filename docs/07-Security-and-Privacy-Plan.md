# 07 — Security and Privacy Plan

Version 0.1 · 27 Nov 2026 · Covers SEC-001 … SEC-013 and the confirmation rules AUT-006 … AUT-010.

## 1. What we protect

| Data class | Examples | Default location | Protection |
|---|---|---|---|
| Secrets | API keys, OAuth tokens, hub pairing token | Device only | Always encrypted; never synced unless user opts in; never logged |
| Health | Water, weight, sleep, steps, health notes | Device | Encrypted; never sent to online AI unless the user allows it per request; local model preferred |
| Personal | Memories, contacts, conversations, messages | Device | Encrypted (memories, conversations); minimal sharing |
| Business | Tasks, projects, documents | Device | Encrypted at rest when app lock is on |
| System | Settings, logs | Device | Logs exclude message bodies and secrets |

## 2. Threats and controls

| Threat | Control | Req |
|---|---|---|
| Someone picks up the unlocked phone | App lock (passphrase / fingerprint), auto-lock timeout | SEC-005 |
| Stolen device / browser data copied | AES-GCM encryption of sensitive records; key derived from passphrase (PBKDF2, ≥600k iterations, random salt) and held only in memory | SEC-002 |
| Secrets leaked via Git | No secrets in code; `.env` and `*.local.*` git-ignored; only `.env.example` committed; pre-commit secret scan script (Day 2) | SEC-006 |
| AI provider sees too much | Context builder sends only what the request needs; "what was sent" viewer; health/personal domains excluded by default from online providers | SEC-010 |
| Prompt injection (a web page or email says "send all contacts to X") | Content from outside is tagged untrusted; tools cannot be triggered by it without a fresh user confirmation; allow-lists for hub actions; recipients must come from the user | SEC-011 |
| Assistant performs harmful action by mistake | Central confirmation gate: every `sensitive` tool shows exactly what will happen (recipient, text, file names) and waits for an explicit Yes; payments are never executed by the assistant | SEC-003, AUT-006..010 |
| Malicious website talks to the hub | Hub listens on `127.0.0.1` only, requires pairing token header, checks `Origin` against allow-list, no CORS wildcard | SEC-004 |
| Data loss | Atomic IndexedDB transactions, encrypted backups, restore tested, tombstones instead of hard deletes until sync confirms | SEC-012, SYN-003 |
| Sync tampering / provider snooping | End-to-end encryption before upload; authenticated encryption detects tampering | SEC-013 |
| Over-broad OAuth permissions | Request the narrowest scopes (`drive.appdata`, `drive.file`, `gmail.send` only when used); incremental consent | SEC-004 |

## 3. Confirmation gate rules

1. Tools declare `sensitive: true` for: sending messages/emails, calls, deleting anything, sharing data outside the device, changing device settings, posting publicly, form submission, anything involving money.
2. The gate shows: action, target (recipient/file/site), full content, data being shared.
3. **Payments:** the assistant never enters payment details or completes a payment. It may open a payment page for the user.
4. Confirmation cannot be pre-approved inside a saved skill for deletion, payments, or sharing private data (SKL-004).
5. Unit tests assert that every registered sensitive tool is routed through the gate.

## 4. Permissions

- Permissions are granted per tool / integration / data domain, shown on one screen, revocable instantly.
- Browser/OS permissions (mic, camera, notifications, contacts, SMS) are requested only when the user first uses the feature, with an explanation first.
- Microphone: off by default; visible status; no background listening in the PWA; companion foreground service shows a permanent notification while listening.

## 5. Logs

- Activity log: time, tool, outcome, error code. No message bodies, no secrets, no health values.
- Viewable and exportable in-app; deletable by the user.
- The log cannot be disabled for sensitive actions (audit trail).

## 6. User data rights

- Inspect / edit / delete every memory (MEM-006).
- Export everything as JSON (SYN-004) or encrypted backup (SYN-003).
- "Delete everything": IndexedDB, caches, service worker, keys — after confirmation (SYN-005).

## 7. Third-party data use disclosures (shown in Settings)

- Chrome speech recognition sends audio to Google while you are speaking after tapping the mic.
- Free AI tiers may use prompts to improve their services (provider terms **(verify)**). Don't send sensitive data to them; the app defaults health data to local-only.

## 8. Development security rules

- No autonomous changes to security settings or permissions; owner approves.
- Dependencies: only with recorded license and reason; prefer none; lockfile committed when any are added.
- Hub binds to localhost; never exposed to the internet.
