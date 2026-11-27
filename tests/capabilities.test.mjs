import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectCapabilities, buildReport, summarizeEnvironment, checkWebGPUAdapter, voiceLanguageSummary } from '../app/src/core/capabilities.js';

test('WebGPU: API present but no adapter is reported as NOT usable', async () => {
  const r = await checkWebGPUAdapter({ navigator: { gpu: { requestAdapter: async () => null } } });
  assert.equal(r.available, false);
  assert.match(r.detail, /No GPU adapter/);
});

test('WebGPU: real adapter is reported with its details', async () => {
  const adapter = { info: { vendor: 'intel', architecture: 'gen-7' }, limits: { maxBufferSize: 256 * 1048576 } };
  const r = await checkWebGPUAdapter({ navigator: { gpu: { requestAdapter: async () => adapter } } });
  assert.equal(r.available, true);
  assert.match(r.detail, /intel \/ gen-7, maxBuffer 256 MB/);
});

test('WebGPU: missing API, errors and hangs are handled', async () => {
  assert.equal((await checkWebGPUAdapter({})).available, false);
  const err = await checkWebGPUAdapter({ navigator: { gpu: { requestAdapter: async () => { throw new Error('boom'); } } } });
  assert.match(err.detail, /boom/);
  const hang = await checkWebGPUAdapter({ navigator: { gpu: { requestAdapter: () => new Promise(() => {}) } } }, 20);
  assert.match(hang.detail, /timed out/);
});

test('voice summary splits project languages into offline and online voices', () => {
  const voices = [
    { name: 'Microsoft Zira', lang: 'en-US', localService: true },
    { name: 'Google हिन्दी', lang: 'hi-IN', localService: false },
    { name: 'Urdu Voice', lang: 'ur_PK', localService: true },
  ];
  const s = Object.fromEntries(voiceLanguageSummary(voices).map((l) => [l.code, l]));
  assert.deepEqual(s.en.offline, ['Microsoft Zira']);
  assert.deepEqual(s.hi.online, ['Google हिन्दी']);
  assert.deepEqual(s.ur.offline, ['Urdu Voice']);
  assert.equal(s.ar.offline.length + s.ar.online.length, 0);
  assert.equal(s.pa.offline.length + s.pa.online.length, 0);
});

const byId = (caps) => Object.fromEntries(caps.map((c) => [c.id, c]));

test('empty environment reports every capability as missing, with a reason', () => {
  const caps = detectCapabilities({});
  assert.ok(caps.length >= 15);
  for (const c of caps) {
    assert.equal(c.available, false, c.id);
    assert.ok(c.note.length > 0, `${c.id} needs a "missing" note`);
    assert.ok(c.affects.length > 0, `${c.id} must map to requirement IDs`);
  }
});

test('detects features present in a Chrome-like environment', () => {
  const env = {
    isSecureContext: true, indexedDB: {}, crypto: { subtle: {} }, speechSynthesis: {},
    webkitSpeechRecognition: function () {}, AudioContext: function () {}, Notification: {}, PushManager: {},
    PublicKeyCredential: {}, showOpenFilePicker: () => {},
    navigator: { serviceWorker: {}, mediaDevices: { getUserMedia() {} }, contacts: { select() {} },
      share() {}, wakeLock: {}, storage: { persist() {} }, vibrate() {} },
  };
  const caps = byId(detectCapabilities(env));
  for (const id of ['secureContext', 'serviceWorker', 'indexedDB', 'webCrypto', 'speechSynthesis', 'speechRecognition',
    'microphone', 'audioContext', 'notifications', 'push', 'contactPicker', 'fileSystemAccess', 'webShare',
    'wakeLock', 'storageManager', 'webAuthn', 'vibration']) {
    assert.equal(caps[id].available, true, id);
    assert.equal(caps[id].note, '');
  }
  assert.equal(caps.webGPU.available, false);
});

test('a throwing property access is treated as "missing", not a crash', () => {
  const env = { get navigator() { throw new Error('blocked'); } };
  assert.doesNotThrow(() => detectCapabilities(env));
});

test('report includes device summary, every capability line and voices', () => {
  const env = { navigator: { userAgent: 'UA', language: 'ur-PK', languages: ['ur-PK', 'en'], hardwareConcurrency: 8 } };
  const report = buildReport(env, [{ name: 'Urdu voice', lang: 'ur-PK', localService: true }], new Date('2026-11-27T00:00:00Z'));
  assert.match(report, /2026-11-27T00:00:00.000Z/);
  assert.match(report, /"language":"ur-PK"/);
  assert.match(report, /Urdu voice \[ur-PK\] local/);
  assert.equal(report.split('\n').filter((l) => /^(YES|NO )/.test(l)).length, detectCapabilities(env).length);
  assert.equal(summarizeEnvironment(env).cpuThreads, 8);
});
