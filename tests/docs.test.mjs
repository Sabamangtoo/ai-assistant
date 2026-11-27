// Guards rule 9: no selected requirement may be silently dropped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, docPath, readRequirements, readRoadmapDays, expandIdList } from '../scripts/lib/requirements.mjs';

const DELIVERABLES = [
  '01-Complete-Requirements-Specification.md', '02-Technical-Feasibility-Assessment.md', '03-System-Architecture.md',
  '04-Technology-Stack-Decision.md', '05-Development-Roadmap.md', '06-Feature-Traceability-Matrix.md',
  '07-Security-and-Privacy-Plan.md', '08-Daily-Progress-Tracker.md',
];
const STATUSES = ['NOT STARTED', 'IN PROGRESS', 'IMPLEMENTED', 'TESTED', 'VERIFIED', 'BLOCKED', 'CARRIED FORWARD'];

test('all Day 1 deliverable documents exist', () => {
  for (const d of DELIVERABLES) assert.ok(existsSync(docPath(d)), d);
  assert.ok(existsSync(join(ROOT, 'README.md')));
});

test('requirement IDs are unique', () => {
  const ids = readRequirements().map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 150);
});

test('all 25 integrations are specified', () => {
  const ints = readRequirements().filter((r) => r.id.startsWith('INT-'));
  assert.equal(ints.length, 25);
});

test('every requirement is in the traceability matrix', () => {
  const matrix = readFileSync(docPath('06-Feature-Traceability-Matrix.md'), 'utf8');
  for (const r of readRequirements()) assert.ok(matrix.includes(`| ${r.id} |`), `${r.id} missing from doc 06 — run npm run docs:trace`);
});

test('every requirement is scheduled on a roadmap day', () => {
  const days = readRoadmapDays();
  const missing = readRequirements().filter((r) => !days.has(r.id)).map((r) => r.id);
  assert.deepEqual(missing, []);
});

test('status.json uses only the agreed labels and known IDs', () => {
  const ids = new Set(readRequirements().map((r) => r.id));
  const status = JSON.parse(readFileSync(docPath('status.json'), 'utf8'));
  for (const [id, s] of Object.entries(status)) {
    assert.ok(ids.has(id), `unknown id ${id}`);
    assert.ok(STATUSES.includes(s.status), `${id}: ${s.status}`);
  }
});

test('ID list expansion handles ranges and inherited prefixes', () => {
  assert.deepEqual(expandIdList('VOI-001, 004, 007..009, SEC-010'),
    ['VOI-001', 'VOI-004', 'VOI-007', 'VOI-008', 'VOI-009', 'SEC-010']);
});
