// Permission manager (SEC-004). Every tool declares which permissions it needs;
// permissions are listed on the Settings screen and can be revoked at any time (takes effect immediately).
// Unknown permissions are never granted.

const SETTING_KEY = 'permissions';

export function createPermissions(db, log) {
  const defs = new Map();
  let state = null; // { [id]: boolean } — loaded lazily

  async function load() {
    if (!state) state = (await db.get('settings', SETTING_KEY))?.grants ?? {};
    return state;
  }
  async function save() { await db.put('settings', { key: SETTING_KEY, grants: state }); }

  return {
    /** @param {{id: string, label: string, description: string, sensitive?: boolean, defaultGranted?: boolean}} def */
    define(def) {
      if (!def?.id || !def.label) throw new Error('Permission needs id and label');
      if (defs.has(def.id)) throw new Error(`Permission ${def.id} already defined`);
      defs.set(def.id, Object.freeze({ sensitive: false, defaultGranted: false, ...def }));
    },
    labelOf: (id) => defs.get(id)?.label,
    async isGranted(id) {
      const def = defs.get(id);
      if (!def) return false;
      const s = await load();
      return id in s ? s[id] === true : def.defaultGranted === true;
    },
    async set(id, granted) {
      if (!defs.has(id)) throw new Error(`Unknown permission ${id}`);
      await load();
      state[id] = granted === true;
      await save();
      await log?.add({ kind: 'security', event: `permission ${granted ? 'granted' : 'revoked'}`, tool: id, outcome: 'ok' });
    },
    grant(id) { return this.set(id, true); },
    revoke(id) { return this.set(id, false); },
    async list() {
      const out = [];
      for (const def of defs.values()) out.push({ ...def, granted: await this.isGranted(def.id) });
      return out;
    },
  };
}
