import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickVoice, loadVoices, speakTest, baseLang } from '../app/src/voice/voices.js';

const V = (name, lang, localService = false) => ({ name, lang, localService });
const voices = [V('Google US English', 'en-US'), V('Zira', 'en-US', true), V('UK', 'en-GB', true), V('Google हिन्दी', 'hi-IN')];

test('baseLang handles - and _', () => {
  assert.equal(baseLang('hi-IN'), 'hi');
  assert.equal(baseLang('ur_PK'), 'ur');
  assert.equal(baseLang(undefined), '');
});

test('pickVoice prefers exact language, then offline', () => {
  assert.equal(pickVoice(voices, 'en-US').name, 'Zira');
  const au = pickVoice(voices, 'en-AU'); // no exact match: any offline English voice
  assert.equal(au.localService, true);
  assert.equal(baseLang(au.lang), 'en');
  assert.equal(pickVoice(voices, 'hi-IN').name, 'Google हिन्दी');
  assert.equal(pickVoice(voices, 'ur-PK'), null);
  assert.equal(pickVoice([], 'en-US'), null);
});

test('loadVoices waits for voices that appear late (Android behaviour)', async () => {
  let calls = 0;
  const synth = { getVoices: () => (++calls >= 3 ? voices : []) };
  const got = await loadVoices(synth, { timeoutMs: 1000, intervalMs: 5 });
  assert.equal(got.length, 4);
});

test('loadVoices gives up with an empty list after the timeout', async () => {
  const got = await loadVoices({ getVoices: () => [] }, { timeoutMs: 30, intervalMs: 5 });
  assert.deepEqual(got, []);
  assert.deepEqual(await loadVoices(undefined), []);
});

function fakeEnv(behaviour) {
  class Utt { constructor(text) { this.text = text; } }
  const synth = {
    spoken: [], cancel() {},
    speak(u) {
      this.spoken.push(u);
      if (behaviour === 'ok') { u.onstart(); u.onend(); }
      if (behaviour === 'error') u.onerror({ error: 'synthesis-failed' });
      if (behaviour === 'silent-end') u.onend();
    },
  };
  return { speechSynthesis: synth, SpeechSynthesisUtterance: Utt };
}

test('speakTest reports success with the chosen voice and sets lang', async () => {
  const env = fakeEnv('ok');
  const r = await speakTest(env, 'hi', 'en-US', voices);
  assert.equal(r.ok, true);
  assert.match(r.detail, /Zira \(offline\)/);
  assert.equal(env.speechSynthesis.spoken[0].lang, 'en-US');
});

test('speakTest uses the device default engine when no voice is listed', async () => {
  const r = await speakTest(fakeEnv('ok'), 'नमस्ते', 'hi-IN', []);
  assert.equal(r.ok, true);
  assert.match(r.detail, /device default engine for hi-IN/);
});

test('speakTest reports errors, silent endings and hangs as failures', async () => {
  assert.match((await speakTest(fakeEnv('error'), 'x', 'en-US', [])).detail, /synthesis-failed/);
  assert.equal((await speakTest(fakeEnv('silent-end'), 'x', 'en-US', [])).ok, false);
  const hang = await speakTest(fakeEnv('hang'), 'x', 'en-US', [], { timeoutMs: 20 });
  assert.equal(hang.ok, false);
  assert.match(hang.detail, /No speech started/);
  assert.equal((await speakTest({}, 'x', 'en-US', [])).ok, false);
});
