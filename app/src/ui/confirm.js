// Confirmation dialog used by the tool gate (SEC-003). Shows exactly what will happen.
// "Cancel" has focus by default; Escape, closing or any error = No.
import { h } from './dom.js';

/** @param {{action: string, target?: string, content?: string, shares?: string, untrusted?: boolean, irreversible?: boolean}} d */
export function confirmDialog(d) {
  return new Promise((resolve) => {
    const rows = [
      ['Action', d.action],
      ['To / target', d.target],
      ['Content', d.content],
      ['Data shared', d.shares],
    ].filter(([, v]) => v);
    const cancel = h('button', { type: 'button', class: 'secondary', value: 'no' }, 'Cancel');
    const yes = h('button', { type: 'button', class: 'danger', value: 'yes' }, 'Yes, do it');
    const dlg = h('dialog', { class: 'confirm', 'aria-labelledby': 'confirm-title' },
      h('h2', { id: 'confirm-title' }, 'Please confirm'),
      d.untrusted ? h('p', { class: 'warn-box' }, 'This request came from outside content (a web page, email or document), not from you directly. Only continue if you asked for it.') : null,
      h('dl', {}, rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
      d.irreversible ? h('p', { class: 'warn-box' }, 'This cannot be undone.') : null,
      h('div', { class: 'actions' }, cancel, yes),
    );
    let answered = false;
    const finish = (v) => { if (answered) return; answered = true; dlg.close(); dlg.remove(); resolve(v); };
    cancel.addEventListener('click', () => finish(false));
    yes.addEventListener('click', () => finish(true));
    dlg.addEventListener('cancel', () => finish(false)); // Escape key
    dlg.addEventListener('close', () => finish(false));
    document.body.append(dlg);
    try { dlg.showModal(); cancel.focus(); } catch { finish(false); }
  });
}
