// Settings screen: security (passphrase vault), permissions, storage self-test, activity log.
import { h, pill } from './dom.js';
import { getContext, AUTO_LOCK_MS } from '../core/context.js';
import { MIN_PASSPHRASE_LENGTH } from '../data/vault.js';

const pw = (label, autocomplete) => {
  const input = h('input', { type: 'password', autocomplete, minlength: MIN_PASSPHRASE_LENGTH, required: true });
  return { input, row: h('label', { class: 'field' }, h('span', {}, label), input) };
};

export async function settings(root) {
  let ctx;
  try { ctx = await getContext(); }
  catch (err) {
    root.append(h('h1', {}, 'Settings'), h('p', { class: 'warn-box' }, `Local database could not be opened: ${err.message}`));
    return;
  }
  const { vault, permissions, tools, log } = ctx;
  const security = h('section', { class: 'card' });
  const perms = h('section', { class: 'card' });
  const selfTest = h('section', { class: 'card' });
  const logCard = h('section', { class: 'card' });
  root.append(h('h1', {}, 'Settings'), security, perms, selfTest, logCard);

  // ---------- Security ----------
  async function renderSecurity() {
    const msg = h('p', { class: 'hint', role: 'status' });
    const fail = (err) => { msg.replaceChildren(pill('warn', 'Error'), ' ', err.message); };
    const setUp = await vault.isSetUp();
    const head = [h('h2', {}, 'Passphrase & encryption'),
      h('p', {}, 'Status: ', vault.isUnlocked ? pill('ok', 'Unlocked') : setUp ? pill('warn', 'Locked') : pill('warn', 'Not set up'))];

    if (!setUp) {
      const a = pw('New passphrase', 'new-password'), b = pw('Repeat passphrase', 'new-password');
      const form = h('form', { onsubmit: async (e) => {
        e.preventDefault();
        if (a.input.value !== b.input.value) { msg.textContent = 'The two passphrases are different.'; return; }
        msg.textContent = 'Setting up… (this takes a few seconds on purpose — it makes guessing slow)';
        try {
          await vault.setup(a.input.value);
          await navigator.storage?.persist?.();
          renderSecurity();
        } catch (err) { fail(err); }
      } }, a.row, b.row, h('button', { type: 'submit' }, 'Set up encryption'));
      security.replaceChildren(...head,
        h('p', {}, 'Health data, memories, messages and API keys are always encrypted on this device with a key protected by your passphrase.'),
        h('p', { class: 'warn-box' }, `Write your passphrase down somewhere safe. If you forget it, encrypted data cannot be recovered — not even by the developer. Minimum ${MIN_PASSPHRASE_LENGTH} characters; a short sentence is best.`),
        form, msg);
    } else if (!vault.isUnlocked) {
      const p = pw('Passphrase', 'current-password');
      security.replaceChildren(...head,
        h('form', { onsubmit: async (e) => {
          e.preventDefault(); msg.textContent = 'Unlocking…';
          try { await vault.unlock(p.input.value); renderSecurity(); }
          catch (err) { fail(err); p.input.select(); }
        } }, p.row, h('button', { type: 'submit' }, 'Unlock')), msg);
    } else {
      const o = pw('Current passphrase', 'current-password'), n = pw('New passphrase', 'new-password'), r = pw('Repeat new passphrase', 'new-password');
      const change = h('details', {}, h('summary', {}, 'Change passphrase'),
        h('form', { onsubmit: async (e) => {
          e.preventDefault();
          if (n.input.value !== r.input.value) { msg.textContent = 'The new passphrases are different.'; return; }
          msg.textContent = 'Changing…';
          try { await vault.changePassphrase(o.input.value, n.input.value); msg.replaceChildren(pill('ok', 'Changed'), ' Use the new passphrase from now on.'); }
          catch (err) { fail(err); }
        } }, o.row, n.row, r.row, h('button', { type: 'submit' }, 'Change passphrase')));
      security.replaceChildren(...head,
        h('p', { class: 'hint' }, `Locks automatically after ${AUTO_LOCK_MS / 60000} minutes without use.`),
        h('button', { type: 'button', onclick: () => { vault.lock(); } }, 'Lock now'), change, msg);
    }
  }
  vault.onChange(() => { if (security.isConnected) renderSecurity(); });

  // ---------- Permissions ----------
  async function renderPerms() {
    const list = await permissions.list();
    perms.replaceChildren(h('h2', {}, 'Permissions'),
      h('p', { class: 'hint' }, 'What the assistant is allowed to do. Turning one off takes effect immediately. More appear here as features are added.'),
      h('ul', { class: 'plain' }, list.map((p) => {
        const box = h('input', { type: 'checkbox', id: `perm-${p.id}`, checked: p.granted, onchange: async () => { await permissions.set(p.id, box.checked); renderLog(); } });
        return h('li', {}, h('label', { for: `perm-${p.id}`, class: 'check' }, box, h('span', {}, h('strong', {}, p.label), h('br'), h('span', { class: 'hint' }, p.description))));
      })));
  }

  // ---------- Self-test ----------
  const out = h('ul', { class: 'plain' });
  selfTest.append(h('h2', {}, 'Storage self-test'),
    h('p', { class: 'hint' }, 'Checks on this device that data is saved, encrypted, and protected against tampering. Uses temporary test data that is removed afterwards.'),
    h('button', { type: 'button', onclick: async (e) => {
      const btn = e.currentTarget; btn.disabled = true; out.replaceChildren(h('li', {}, 'Running…'));
      const r = await tools.run('storage.self-test');
      btn.disabled = false;
      if (!r.ok) { out.replaceChildren(h('li', {}, pill('warn', 'Failed'), ' ', r.message || r.code)); return; }
      out.replaceChildren(...r.result.steps.map((s) => h('li', {},
        s.ok === null ? pill('warn', 'Skipped') : s.ok ? pill('ok', 'Pass') : pill('warn', 'FAIL'), ' ', s.name, s.detail ? ` — ${s.detail}` : '')));
      renderLog();
    } }, 'Run storage self-test'), out);

  // ---------- Activity log ----------
  async function renderLog(note = '') {
    const entries = await log.list({ limit: 50 });
    const msg = h('span', { class: 'hint', role: 'status' }, note);
    logCard.replaceChildren(h('h2', {}, 'Activity log'),
      h('p', { class: 'hint' }, 'Actions, security events and errors on this device. Message text, secrets and health values are never recorded.'),
      h('div', { class: 'table-wrap' }, entries.length ? h('table', {},
        h('thead', {}, h('tr', {}, ['Time', 'Type', 'Event', 'Result'].map((t) => h('th', {}, t)))),
        h('tbody', {}, entries.map((e) => h('tr', {},
          h('td', {}, new Date(e.time).toLocaleString()), h('td', {}, e.kind),
          h('td', {}, e.event, e.tool ? h('span', { class: 'hint' }, ` (${e.tool})`) : ''),
          h('td', {}, [e.outcome, e.code].filter(Boolean).join(' · ')))))) : h('p', {}, 'No entries yet.')),
      h('p', {},
        h('button', { type: 'button', class: 'secondary', onclick: async () => {
          const blob = new Blob([await log.exportJSON()], { type: 'application/json' });
          const a = h('a', { href: URL.createObjectURL(blob), download: `activity-log-${new Date().toISOString().slice(0, 10)}.json` });
          document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } }, 'Export log'), ' ',
        h('button', { type: 'button', class: 'danger', onclick: async () => {
          const r = await tools.run('activity-log.clear');
          await renderLog(r.ok ? 'Log cleared.' : r.code === 'not-confirmed' ? 'Cancelled — nothing was deleted.' : (r.message || r.code));
        } }, 'Clear log…'), ' ', msg));
  }

  await Promise.all([renderSecurity(), renderPerms(), renderLog()]);
}
