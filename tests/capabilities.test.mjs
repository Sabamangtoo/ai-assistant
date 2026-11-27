import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectCapabilities, buildReport, summarizeEnvironment } from '../app/src/core/capabilities.js';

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
