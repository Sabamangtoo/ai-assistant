// Speech voice helpers (VOI-009, VOI-010, VOI-012).

/** Base language code: "hi-IN" / "hi_IN" -> "hi". */
export const baseLang = (lang) => String(lang || '').toLowerCase().split(/[-_]/)[0];

/**
 * Pick the best voice for a language: exact match first, then same base language;
 * offline (localService) voices preferred. Returns null when none match —
 * the browser may still speak with its default engine if `utterance.lang` is set.
 */
export function pickVoice(voices, lang) {
  const want = String(lang || '').toLowerCase().replace('_', '-');
  const score = (v) => {
    const l = String(v.lang || '').toLowerCase().replace('_', '-');
    if (l === want) return 3 + (v.localService ? 1 : 0);
    if (baseLang(l) === baseLang(want)) return 1 + (v.localService ? 1 : 0);
    return 0;
  };
  let best = null, bestScore = 0;
  for (const v of voices) { const s = score(v); if (s > bestScore) { best = v; bestScore = s; } }
  return best;
}

/**
 * Voices load asynchronously, and on Android Chrome they can take several seconds
 * (or only appear after the first speak()). Poll until some appear or time runs out.
 */
export function loadVoices(synth, { timeoutMs = 5000, intervalMs = 250 } = {}) {
  if (!synth) return Promise.resolve([]);
  return new Promise((resolve) => {
    const start = Date.now();
    const check = () => {
      const v = synth.getVoices();
      if (v.length || Date.now() - start >= timeoutMs) { synth.removeEventListener?.('voiceschanged', check); resolve(v); return; }
      setTimeout(check, intervalMs);
    };
    synth.addEventListener?.('voiceschanged', check, { once: true });
    check();
  });
}

/**
 * Speak a test sentence and report what really happened (start / end / error).
 * @returns {Promise<{ok: boolean, detail: string}>}
 */
export function speakTest(env, text, lang, voices, { timeoutMs = 8000 } = {}) {
  const synth = env.speechSynthesis;
  const Utt = env.SpeechSynthesisUtterance;
  if (!synth || !Utt) return Promise.resolve({ ok: false, detail: 'Text-to-speech not supported' });
  return new Promise((resolve) => {
    const u = new Utt(text);
    u.lang = lang;
    const voice = pickVoice(voices, lang);
    if (voice) u.voice = voice;
    const using = voice ? `${voice.name}${voice.localService ? ' (offline)' : ' (online)'}` : `device default engine for ${lang}`;
    let started = false;
    const timer = setTimeout(() => {
      synth.cancel();
      resolve({ ok: false, detail: started ? `Started but did not finish within ${timeoutMs / 1000}s (${using})` : `No speech started within ${timeoutMs / 1000}s (${using})` });
    }, timeoutMs);
    u.onstart = () => { started = true; };
    u.onend = () => { clearTimeout(timer); resolve({ ok: started, detail: started ? `Spoke using ${using}` : `Ended without speaking (${using})` }); };
    u.onerror = (e) => { clearTimeout(timer); resolve({ ok: false, detail: `Error "${e.error || 'unknown'}" (${using})` }); };
    synth.cancel();
    synth.speak(u);
  });
}
