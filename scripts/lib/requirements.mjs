// Helpers that read requirement IDs out of the Markdown docs.
// Used by scripts/gen-traceability.mjs and tests/docs.test.mjs.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const docPath = (name) => join(ROOT, 'docs', name);

const ID_ROW = /^\|\s*([A-Z]{2,4}-\d{3})\s*\|\s*([^|]+?)\s*\|\s*(P[0-2])\s*\|\s*([^|]+?)\s*\|/;

/** Parse requirement rows from 01-Complete-Requirements-Specification.md */
export function readRequirements() {
  const text = readFileSync(docPath('01-Complete-Requirements-Specification.md'), 'utf8');
  const reqs = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(ID_ROW);
    if (m) reqs.push({ id: m[1], title: m[2], priority: m[3], platform: m[4] });
  }
  return reqs;
}

/**
 * Expand a reference list such as "VOI-001, 004, 007..015, SEC-001..004"
 * into individual IDs. A bare number inherits the last seen prefix.
 */
export function expandIdList(text) {
  const out = [];
  let prefix = null;
  const tokens = text.match(/[A-Z]{2,4}-\d{3}(?:\.\.\d{3})?|\b\d{3}(?:\.\.\d{3})?\b/g) || [];
  for (const tok of tokens) {
    let body = tok;
    const pm = tok.match(/^([A-Z]{2,4})-(.*)$/);
    if (pm) { prefix = pm[1]; body = pm[2]; }
    if (!prefix) continue;
    const [a, b] = body.split('..').map(Number);
    for (let n = a; n <= (b ?? a); n++) out.push(`${prefix}-${String(n).padStart(3, '0')}`);
  }
  return out;
}

/** Map requirement ID -> roadmap day number, from 05-Development-Roadmap.md */
export function readRoadmapDays() {
  const text = readFileSync(docPath('05-Development-Roadmap.md'), 'utf8');
  const days = new Map();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\|\s*(\d+)\s*\|\s*([^|]+)\|\s*[^|]+\|\s*([^|]+)\|/);
    if (!m) continue;
    for (const id of expandIdList(m[3])) if (!days.has(id)) days.set(id, Number(m[1]));
  }
  return days;
}
