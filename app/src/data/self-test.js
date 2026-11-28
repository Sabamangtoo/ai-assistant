// Storage self-test: proves on the real device that data is saved, read back, encrypted at rest,
// and that tampering is detected. Uses throw-away records that are always removed afterwards.

export async function runSelfTest({ repo, vault }) {
  const steps = [];
  const step = (name, ok, detail = '') => steps.push({ name, ok, detail });
  const created = [];
  const marker = `SELFTEST-${globalThis.crypto.randomUUID()}`;
  try {
    const plain = await repo.create({ type: 'selftest', domain: 'system', body: { marker } });
    created.push(plain.id);
    const back = await repo.get(plain.id);
    step('Save and read back a record', back?.body?.marker === marker);

    const raw = await repo.getRaw(plain.id);
    step('Record is stored in the local database', !!raw && raw.id === plain.id);

    if (!vault.isUnlocked) {
      step('Encryption at rest', null, 'Skipped — set up or unlock the passphrase vault first');
      step('Tampering is detected', null, 'Skipped — vault locked');
    } else {
      const sec = await repo.create({ type: 'selftest', domain: 'health', body: { marker } });
      created.push(sec.id);
      const rawSec = await repo.getRaw(sec.id);
      const hidden = rawSec.enc === true && !JSON.stringify(rawSec).includes(marker);
      const readable = (await repo.get(sec.id))?.body?.marker === marker;
      step('Encryption at rest', hidden && readable,
        hidden && readable ? 'Stored as ciphertext, decrypts correctly' : 'Health record was not properly encrypted');

      const ct = rawSec.body.ct;
      const flipped = (ct[0] === 'A' ? 'B' : 'A') + ct.slice(1);
      let detected = false;
      try { await vault.decrypt({ ...rawSec.body, ct: flipped }); } catch { detected = true; }
      step('Tampering is detected', detected);
    }
  } catch (err) {
    step('Unexpected error', false, `${err?.name || 'Error'}: ${err?.message || err}`);
  } finally {
    for (const id of created) await repo.purge(id).catch(() => {});
    const left = (await Promise.all(created.map((id) => repo.getRaw(id)))).filter(Boolean).length;
    step('Test records removed', left === 0);
  }
  return { ok: steps.every((s) => s.ok !== false), steps };
}
