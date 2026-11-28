// Views for the Day 1 shell. Every control here performs a real action.
// Elements are built with h() (textContent, never innerHTML) so device data cannot inject markup.
import { APP_CONFIG } from '../../config/app-config.js';
import { detectCapabilities, buildReport, checkWebGPUAdapter, voiceLanguageSummary } from '../core/capabilities.js';
import { loadVoices, speakTest } from '../voice/voices.js';

/** Tiny element builder: h('p', {class:'x'}, 'text', childEl) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c != null) el.append(c instanceof Node ? c : String(c));
  return el;
}

const SPEECH_TESTS = [
  { lang: 'en-US', label: 'English', text: 'Hello, I am your assistant. Speech is working.' },
  { lang: 'hi-IN', label: 'Hindi', text: 'नमस्ते, मैं आपका सहायक हूँ। आवाज़ काम कर रही है।' },
];

function home(root) {
  root.append(
    h('h1', {}, `${APP_CONFIG.name}`),
    h('p', { class: 'lead' }, 'Your local-first personal and business AI assistant. This is the Day 1 foundation.'),
    h('section', { class: 'card' },
      h('h2', {}, 'What works today'),
      h('ul', {},
        h('li', {}, 'Installable app shell that opens offline after the first visit.'),
        h('li', {}, 'Capability Check — shows exactly which assistant features this device and browser can support.'),
      ),
    ),
    h('section', { class: 'card muted' },
      h('h2', {}, 'Not available yet'),
      h('p', {}, 'Chat, voice, tasks, reminders, memory, integrations and automation are planned and will appear here only when they actually work. See About & Status.'),
    ),
    h('a', { class: 'button', href: '#/capabilities' }, 'Run Capability Check'),
  );
}

async function capabilities(root) {
  const caps = detectCapabilities(window);
  const yes = caps.filter((c) => c.available).length;
  const reportBox = h('textarea', { readonly: true, rows: 6, 'aria-label': 'Capability report' });
  const copyMsg = h('span', { class: 'hint', role: 'status' });
  const persistMsg = h('span', { class: 'hint', role: 'status' });
  const swMsg = h('p', { class: 'hint' }, 'Checking service worker…');
  const storageMsg = h('p', { class: 'hint' });

  const table = h('table', {},
    h('thead', {}, h('tr', {}, h('th', {}, 'Feature'), h('th', {}, 'Status'), h('th', {}, 'Affects'), h('th', {}, 'If missing'))),
    h('tbody', {}, caps.map((c) => h('tr', {},
      h('td', {}, c.label),
      h('td', {}, h('span', { class: `pill ${c.available ? 'ok' : 'warn'}` }, c.available ? 'Available' : 'Missing')),
      h('td', { class: 'ids' }, c.affects.join(', ')),
      h('td', {}, c.note),
    ))),
  );

  const voiceList = h('ul', { class: 'voices' }, h('li', {}, 'Loading voices…'));
  const langTable = h('div', { class: 'table-wrap' });
  const gpuMsg = h('p', {}, 'Checking for a usable GPU adapter…');
  let voices = [];
  let gpu = { available: false, detail: 'not checked yet' };
  const speechResults = {};

  root.append(
    h('h1', {}, 'Capability Check'),
    h('p', { class: 'lead' }, `${yes} of ${caps.length} browser features available on this device.`),
    h('section', { class: 'card' }, h('div', { class: 'table-wrap' }, table)),
    h('section', { class: 'card' },
      h('h2', {}, 'In-browser AI (WebGPU adapter)'),
      h('p', { class: 'hint' }, 'The API being present is not enough — a real GPU adapter is needed to run AI models in the browser (AI-002, AI-013).'),
      gpuMsg),
    h('section', { class: 'card' },
      h('h2', {}, 'Test spoken replies'),
      h('p', { class: 'hint' }, 'Plays a short sentence and reports whether speech really started and finished (VOI-010). Turn your volume up.'),
      SPEECH_TESTS.map((t) => {
        const msg = h('span', { class: 'hint', role: 'status' });
        return h('p', {},
          h('button', { type: 'button', onclick: async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            msg.textContent = 'Speaking…';
            const r = await speakTest(window, t.text, t.lang, voices);
            msg.replaceChildren(h('span', { class: `pill ${r.ok ? 'ok' : 'warn'}` }, r.ok ? 'Worked' : 'Failed'), ' ', r.detail);
            speechResults[t.label] = `${r.ok ? 'YES' : 'NO '}  Speak ${t.label}: ${r.detail}`;
            btn.disabled = false;
            await refreshVoices();
          } }, `Speak ${t.label} test`), ' ', msg);
      }),
      h('button', { type: 'button', onclick: () => refreshVoices() }, 'Reload voice list')),
    h('section', { class: 'card' },
      h('h2', {}, 'Spoken-reply voices for the project languages'),
      h('p', { class: 'hint' }, 'Needed for multilingual spoken replies (VOI-012). Offline = works without internet.'),
      langTable),
    h('section', { class: 'card' },
      h('h2', {}, 'All speech voices on this device'),
      h('p', { class: 'hint' }, '"local" = works offline.'),
      voiceList),
    h('section', { class: 'card' },
      h('h2', {}, 'Storage and offline'),
      swMsg, storageMsg,
      h('button', { type: 'button', onclick: async () => {
        if (!navigator.storage?.persist) { persistMsg.textContent = 'Not supported by this browser.'; return; }
        const granted = await navigator.storage.persist();
        persistMsg.textContent = granted ? 'Granted: browser will not auto-clear app data.' : 'Not granted (browser decides; installing the app usually helps).';
      } }, 'Request persistent storage'), ' ', persistMsg),
    h('section', { class: 'card' },
      h('h2', {}, 'Share this report'),
      h('p', { class: 'hint' }, 'Copy and paste it to Claude so the plan can be adjusted to your phone.'),
      reportBox,
      h('button', { type: 'button', onclick: async () => {
        reportBox.select();
        try { await navigator.clipboard.writeText(reportBox.value); copyMsg.textContent = 'Copied.'; }
        catch { copyMsg.textContent = 'Copy blocked — text is selected, copy it manually.'; }
      } }, 'Copy report'), ' ', copyMsg),
  );

  async function refreshVoices() {
    voices = await loadVoices(window.speechSynthesis);
    voiceList.replaceChildren(...(voices.length
      ? voices.map((v) => h('li', {}, `${v.name} — ${v.lang}${v.localService ? ' (local)' : ''}`))
      : [h('li', {}, 'No voices reported by this browser. Try "Speak English test" — some phones only list voices after the first spoken sentence.')]));
    const langs = voiceLanguageSummary(voices);
    langTable.replaceChildren(h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Language'), h('th', {}, 'Offline voice'), h('th', {}, 'Online voice'))),
      h('tbody', {}, langs.map((l) => h('tr', {},
        h('td', {}, l.label),
        h('td', {}, h('span', { class: `pill ${l.offline.length ? 'ok' : 'warn'}` }, l.offline.length ? l.offline.join(', ') : 'None')),
        h('td', {}, h('span', { class: `pill ${l.online.length ? 'ok' : 'warn'}` }, l.online.length ? l.online.join(', ') : 'None')),
      )))));
    reportBox.value = buildReport(window, voices, new Date(), [
      `${gpu.available ? 'YES' : 'NO '}  WebGPU adapter: ${gpu.detail}`,
      ...Object.values(speechResults),
      ...langs.map((l) => `Voice ${l.label}: offline=${l.offline.length} online=${l.online.length}`),
    ]);
  }

  gpu = await checkWebGPUAdapter(window);
  gpuMsg.replaceChildren(
    h('span', { class: `pill ${gpu.available ? 'ok' : 'warn'}` }, gpu.available ? 'Adapter found' : 'No usable adapter'), ' ', gpu.detail);
  await refreshVoices();

  if (navigator.serviceWorker) {
    const reg = await navigator.serviceWorker.getRegistration();
    swMsg.textContent = reg?.active ? 'Service worker active — app shell is cached for offline use.'
      : reg ? 'Service worker installing — reload once to finish.' : 'Service worker not registered.';
  } else swMsg.textContent = 'Service workers unsupported (or page not on HTTPS/localhost).';

  if (navigator.storage?.estimate) {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    storageMsg.textContent = `Using ${(usage / 1048576).toFixed(1)} MB of ~${(quota / 1073741824).toFixed(1)} GB allowed. Persistent: ${persisted ? 'yes' : 'no'}.`;
  }
}

function about(root) {
  root.append(
    h('h1', {}, 'About & Status'),
    h('section', { class: 'card' },
      h('dl', {},
        h('dt', {}, 'Version'), h('dd', {}, APP_CONFIG.version),
        h('dt', {}, 'Build'), h('dd', {}, APP_CONFIG.buildDay),
        h('dt', {}, 'Your data'), h('dd', {}, 'Nothing is stored or sent anywhere yet. When storage arrives it will be on this device first, encrypted.'),
      )),
    h('section', { class: 'card' },
      h('h2', {}, 'Where to see progress'),
      h('p', {}, 'Every requirement and its status (NOT STARTED → TESTED → VERIFIED) is tracked in docs/06-Feature-Traceability-Matrix.md in the project folder.'),
    ),
  );
}

export const views = { home, capabilities, about };
