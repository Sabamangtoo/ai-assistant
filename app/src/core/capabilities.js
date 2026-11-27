// Capability detector: reports which browser features this device really has.
// It is a pure function of an "environment" object so it can be unit-tested in Node
// with fake environments; in the browser we pass the real `window`.

/**
 * @typedef {{ id: string, label: string, available: boolean, affects: string[], note: string }} Capability
 */

/** Each check: id, label, requirement IDs it affects, test(env) -> boolean, note when missing. */
const CHECKS = [
  ['secureContext', 'Secure context (HTTPS or localhost)', ['PLT-001', 'VOI-004', 'SEC-002'],
    (w) => w.isSecureContext === true, 'Mic, camera, service worker and encryption need HTTPS or localhost.'],
  ['serviceWorker', 'Service worker (offline + install)', ['PLT-001', 'OFF-001'],
    (w) => !!w.navigator?.serviceWorker, 'App cannot work offline or be installed.'],
  ['indexedDB', 'IndexedDB (local database)', ['DATA-001', 'SEC-001'],
    (w) => !!w.indexedDB, 'Local data storage unavailable.'],
  ['webCrypto', 'WebCrypto (encryption)', ['SEC-002', 'SYN-003'],
    (w) => !!w.crypto?.subtle, 'Encryption unavailable (usually because the page is not HTTPS).'],
  ['speechSynthesis', 'Text-to-speech', ['VOI-010', 'VOI-009', 'VOI-012'],
    (w) => !!w.speechSynthesis, 'Spoken replies unavailable.'],
  ['speechRecognition', 'Speech recognition (browser)', ['VOI-004', 'VOI-011'],
    (w) => !!(w.SpeechRecognition || w.webkitSpeechRecognition), 'Voice input needs another engine (companion/hub).'],
  ['microphone', 'Microphone access API', ['VOI-004', 'VOI-008'],
    (w) => !!w.navigator?.mediaDevices?.getUserMedia, 'No microphone/camera access API.'],
  ['audioContext', 'Web Audio (voice activity detection)', ['VOI-008', 'VOI-007'],
    (w) => !!(w.AudioContext || w.webkitAudioContext), 'Voice activity detection unavailable.'],
  ['notifications', 'Notifications', ['NOT-001', 'BIZ-003', 'PRO-001'],
    (w) => 'Notification' in w, 'Reminders can only show inside the open app.'],
  ['push', 'Web Push', ['NOT-001'],
    (w) => 'PushManager' in w, 'Push messages unavailable.'],
  ['contactPicker', 'Contact Picker', ['DEV-003'],
    (w) => !!w.navigator?.contacts?.select, 'Contacts need the Android companion app.'],
  ['fileSystemAccess', 'File System Access (open/save files)', ['DEV-009', 'BIZ-011'],
    (w) => typeof w.showOpenFilePicker === 'function', 'Files can still be uploaded/downloaded, but not edited in place.'],
  ['webShare', 'Web Share', ['DEV-006', 'INT-001'],
    (w) => typeof w.navigator?.share === 'function', 'Sharing to other apps unavailable; links still work.'],
  ['wakeLock', 'Screen Wake Lock', ['VOI-002'],
    (w) => !!w.navigator?.wakeLock, 'Screen may sleep during hands-free use.'],
  ['webGPU', 'WebGPU API present (adapter checked separately)', ['AI-002', 'AI-013'],
    (w) => !!w.navigator?.gpu, 'In-browser local AI models not possible on this device; use hub/online models.'],
  ['storageManager', 'Storage estimate / persistence', ['DATA-001', 'SEC-012'],
    (w) => !!w.navigator?.storage?.persist, 'Browser may clear data under storage pressure.'],
  ['webAuthn', 'WebAuthn (fingerprint app lock)', ['SEC-005'],
    (w) => !!w.PublicKeyCredential, 'App lock will use passphrase only.'],
  ['vibration', 'Vibration', ['NOT-001'],
    (w) => typeof w.navigator?.vibrate === 'function', 'No vibration feedback.'],
];

/**
 * @param {any} env - normally `window`
 * @returns {Capability[]}
 */
export function detectCapabilities(env) {
  return CHECKS.map(([id, label, affects, test, missingNote]) => {
    let available = false;
    try { available = Boolean(test(env)); } catch { available = false; }
    return { id, label, available, affects, note: available ? '' : missingNote };
  });
}

/** Short device summary for the copyable report. */
export function summarizeEnvironment(env) {
  const n = env.navigator || {};
  return {
    userAgent: n.userAgent || 'unknown',
    language: n.language || 'unknown',
    languages: Array.isArray(n.languages) ? [...n.languages] : [],
    online: n.onLine ?? null,
    cpuThreads: n.hardwareConcurrency ?? null,
    deviceMemoryGB: n.deviceMemory ?? null, // Chrome only, rounded by the browser
    screen: env.screen ? `${env.screen.width}x${env.screen.height}` : 'unknown',
    standalone: !!env.matchMedia?.('(display-mode: standalone)')?.matches,
  };
}

/**
 * The WebGPU API can exist while no usable GPU adapter is available (common on older
 * integrated graphics). Only an actual adapter makes in-browser AI models possible.
 * @returns {Promise<{available: boolean, detail: string}>}
 */
export async function checkWebGPUAdapter(env, timeoutMs = 3000) {
  const gpu = env.navigator?.gpu;
  if (!gpu?.requestAdapter) return { available: false, detail: 'WebGPU API not present' };
  try {
    const adapter = await Promise.race([
      gpu.requestAdapter(),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), timeoutMs)),
    ]);
    if (adapter === 'timeout') return { available: false, detail: 'Adapter request timed out' };
    if (!adapter) return { available: false, detail: 'No GPU adapter (browser blocked or unsupported GPU)' };
    const info = adapter.info || {};
    const name = [info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' / ') || 'unknown GPU';
    const fallback = adapter.isFallbackAdapter || info.isFallbackAdapter ? ', software fallback' : '';
    const maxBuf = adapter.limits?.maxBufferSize ? `, maxBuffer ${Math.round(adapter.limits.maxBufferSize / 1048576)} MB` : '';
    return { available: true, detail: `${name}${fallback}${maxBuf}` };
  } catch (err) {
    return { available: false, detail: `Adapter error: ${err?.message || err}` };
  }
}

/** Languages the project must speak (VOI-012). Roman Urdu uses Latin script, so it has no voice of its own. */
export const PROJECT_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ur', label: 'Urdu' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'ar', label: 'Arabic' },
  { code: 'hi', label: 'Hindi' },
];

/** For each project language, list offline (localService) and online voice names. */
export function voiceLanguageSummary(voices) {
  return PROJECT_LANGUAGES.map(({ code, label }) => {
    const match = voices.filter((v) => String(v.lang || '').toLowerCase().split(/[-_]/)[0] === code);
    return {
      code, label,
      offline: match.filter((v) => v.localService).map((v) => v.name),
      online: match.filter((v) => !v.localService).map((v) => v.name),
    };
  });
}

/** Build a plain-text report the user can paste into a chat. `extra` = additional lines. */
export function buildReport(env, voices = [], date = new Date(), extra = []) {
  const caps = detectCapabilities(env);
  const lines = [
    `Assistant capability report — ${date.toISOString()}`,
    JSON.stringify(summarizeEnvironment(env)),
    ...caps.map((c) => `${c.available ? 'YES' : 'NO '}  ${c.label}`),
    ...extra,
    `Voices (${voices.length}): ${voices.map((v) => `${v.name} [${v.lang}]${v.localService ? ' local' : ''}`).join('; ')}`,
  ];
  return lines.join('\n');
}
