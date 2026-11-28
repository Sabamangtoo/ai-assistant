// Tool registry + confirmation gate (SEC-003, AUT-002, AUT-006..010, SEC-011).
// Every action the assistant can take is a registered tool, and the ONLY way to run one is run(),
// which always: checks permissions -> asks the user to confirm (if sensitive) -> runs -> logs.
// The confirm function is fixed when the registry is created and cannot be replaced later.

/** Categories that are always sensitive (doc 07 §3). */
export const SENSITIVE_CATEGORIES = Object.freeze(['send', 'delete', 'share', 'call', 'settings', 'post', 'submit']);
/** The assistant never executes payments (AUT-008). */
export const FORBIDDEN_CATEGORIES = Object.freeze(['payment']);

export function createToolRegistry({ permissions, log, confirm }) {
  if (typeof confirm !== 'function') throw new Error('A confirm function is required');
  const tools = new Map();

  function register(def) {
    const { name, label, category = 'general', sensitive = false, permissions: needs = [], describe, run } = def || {};
    if (!name || !label || typeof run !== 'function') throw new Error('Tool needs name, label and run()');
    if (tools.has(name)) throw new Error(`Tool ${name} already registered`);
    if (FORBIDDEN_CATEGORIES.includes(category)) {
      throw new Error(`Tool ${name}: "${category}" actions are never executed by the assistant`);
    }
    if (SENSITIVE_CATEGORIES.includes(category) && sensitive !== true) {
      throw new Error(`Tool ${name}: category "${category}" must be marked sensitive`);
    }
    if (sensitive && typeof describe !== 'function') {
      throw new Error(`Tool ${name}: sensitive tools must describe exactly what they will do`);
    }
    tools.set(name, Object.freeze({ name, label, category, sensitive, permissions: Object.freeze([...needs]), describe, run }));
  }

  /**
   * @param {string} name
   * @param {object} args
   * @param {{source?: 'user'|'untrusted'}} [opts] untrusted = request came from web/email content (SEC-011)
   * @returns {Promise<{ok: boolean, code?: string, result?: any, message?: string}>}
   */
  async function run(name, args = {}, { source = 'user' } = {}) {
    const tool = tools.get(name);
    if (!tool) {
      await log.add({ kind: 'error', event: 'unknown tool requested', tool: name, outcome: 'refused', code: 'unknown-tool' });
      return { ok: false, code: 'unknown-tool' };
    }
    for (const p of tool.permissions) {
      if (!(await permissions.isGranted(p))) {
        await log.add({ kind: 'security', event: 'blocked: permission not granted', tool: name, outcome: 'refused', code: p });
        const label = permissions.labelOf?.(p) || p;
        return { ok: false, code: 'permission-denied', message: `Permission "${label}" is off. Turn it on in Settings → Permissions.` };
      }
    }
    if (tool.sensitive || source === 'untrusted') {
      const d = tool.describe ? tool.describe(args) : { action: tool.label };
      const details = {
        tool: name, action: d.action || tool.label, target: d.target ?? '', content: d.content ?? '',
        shares: d.shares ?? '', untrusted: source === 'untrusted', irreversible: !!d.irreversible,
      };
      let answer = false;
      try { answer = await confirm(details); } catch { answer = false; }
      if (answer !== true) {
        await log.add({ kind: 'action', event: 'cancelled at confirmation', tool: name, outcome: 'cancelled', code: 'not-confirmed' });
        return { ok: false, code: 'not-confirmed' };
      }
    }
    try {
      const result = await tool.run(args);
      await log.add({ kind: 'action', event: tool.label, tool: name, outcome: 'ok' });
      return { ok: true, result };
    } catch (err) {
      await log.add({ kind: 'error', event: tool.label, tool: name, outcome: 'failed', code: err?.name || 'Error' });
      return { ok: false, code: 'error', message: err?.message || String(err) };
    }
  }

  const list = () => [...tools.values()].map(({ name, label, category, sensitive, permissions: p }) => ({ name, label, category, sensitive, permissions: p }));

  return Object.freeze({ register, run, list });
}
