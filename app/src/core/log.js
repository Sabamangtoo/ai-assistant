// Activity & error log (SEC-007). Stored locally, viewable and exportable.
// Privacy rule (doc 07 §5): only a fixed set of short fields is kept — no message bodies,
// secrets or health values can be logged, because any other field is dropped.

export const LOG_KINDS = Object.freeze(['action', 'error', 'security', 'system']);
export const LOG_FIELDS = Object.freeze(['kind', 'event', 'tool', 'outcome', 'code']);
export const MAX_ENTRIES = 5000;
const MAX_LEN = 120;

const clean = (v) => (v == null ? undefined : String(v).replace(/[\r\n\t]+/g, ' ').slice(0, MAX_LEN));

/** Keep only allowed fields, shortened. Exported for tests. */
export function sanitizeEntry(entry, now = Date.now()) {
  const out = { time: now };
  for (const f of LOG_FIELDS) { const v = clean(entry?.[f]); if (v !== undefined) out[f] = v; }
  if (!LOG_KINDS.includes(out.kind)) out.kind = 'system';
  if (!out.event) out.event = 'unspecified';
  return out;
}

export function createLog(db, { now = () => Date.now(), maxEntries = MAX_ENTRIES } = {}) {
  let writes = 0;
  const log = {
    async add(entry) {
      const e = sanitizeEntry(entry, now());
      await db.add('log', e);
      if (++writes % 100 === 0) await db.trim('log', maxEntries);
      return e;
    },
    /** Newest first. */
    async list({ limit = 100 } = {}) {
      const all = await db.getAll('log');
      return all.reverse().slice(0, limit);
    },
    async exportJSON() {
      return JSON.stringify({ exportedAt: new Date(now()).toISOString(), entries: await db.getAll('log') }, null, 2);
    },
    /** Clearing is itself recorded, so there is always a trace that the log was cleared. */
    async clear() {
      await db.clear('log');
      return log.add({ kind: 'security', event: 'activity log cleared by user', outcome: 'ok' });
    },
  };
  return log;
}
