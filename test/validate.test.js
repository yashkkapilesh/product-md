import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { loadContext } from '../src/load.js';
import { validate } from '../src/validate.js';
import { RULES } from '../src/rules/index.js';
import { EXAMPLE, TODAY, tmpExample, tmpEmpty, put } from './helpers.js';

const ids = (/** @type {any} */ v) => v.findings.map((/** @type {any} */ f) => f.rule);

test('example has exactly the planted problems', () => {
  const v = validate(loadContext(EXAMPLE), { today: TODAY });
  assert.equal(v.errors, 1);
  assert.equal(v.warnings, 8);
  assert.deepEqual([...new Set(ids(v))].sort(), ['PMD006', 'PMD007', 'PMD008', 'PMD009', 'PMD013']);
});
test('rule ids are unique and every rule is documented', () => {
  assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length);
  for (const r of RULES) assert.ok(r.description.length > 20 && /^PMD\d{3}$/.test(r.id));
});
test('PMD001 no folder / no product.md', () => {
  assert.deepEqual(ids(validate(loadContext(tmpEmpty()), { today: TODAY })), ['PMD001']);
  const d = tmpExample();
  unlinkSync(join(d, 'product/product.md'));
  assert.ok(ids(validate(loadContext(d), { today: TODAY })).includes('PMD001'));
});
test('PMD002 unreadable front matter and YAML', () => {
  const d = tmpExample();
  writeFileSync(join(d, 'product/strategy.md'), '---\nhorizon: 2027\nno colon here\n---\n');
  writeFileSync(join(d, 'product/metrics.yaml'), 'a: |\n  x\n');
  const v = validate(loadContext(d), { today: TODAY });
  assert.equal(v.findings.filter((f) => f.rule === 'PMD002').length, 2);
});
test('PMD003 and PMD005 required fields and sections', () => {
  const d = tmpEmpty();
  put(d, { 'product/product.md': '---\nname: X\n---\n# X\n\n## Problem\n\n' });
  const v = validate(loadContext(d), { today: TODAY });
  const req = v.findings.find((f) => f.rule === 'PMD003');
  assert.match(req?.message ?? '', /one_liner, stage, owner, updated/);
  const secs = v.findings.filter((f) => f.rule === 'PMD005').map((f) => f.message);
  assert.ok(secs.some((m) => /Problem.*empty/.test(m)) && secs.some((m) => /Solution/.test(m)));
});
test('PMD004 bad enum, date and length', () => {
  const d = tmpEmpty();
  put(d, { 'product/product.md': `---\nname: X\none_liner: ${'a'.repeat(150)}\nstage: launched\nowner: PM\nupdated: 2026-13-01\n---\n` });
  const m = validate(loadContext(d), { today: TODAY }).findings.filter((f) => f.rule === 'PMD004').map((f) => f.message).join(' ');
  assert.match(m, /150 characters/);
  assert.match(m, /launched/);
  assert.match(m, /2026-13-01/);
});
test('section aliases count ("What it does" for Solution)', () => {
  const d = tmpEmpty();
  put(d, { 'product/product.md': '---\nname: X\none_liner: y\nstage: beta\nowner: PM\nupdated: 2026-12-01\n---\n## Problem\nP\n## What it does\nS\n## Customers\nU\n' });
  assert.ok(!ids(validate(loadContext(d), { today: TODAY })).includes('PMD005'));
});
test('PMD007 persona id must match file name, and duplicates', () => {
  const d = tmpExample();
  put(d, { 'product/personas/x.md': '---\nid: store-owner\nname: X\nrole: Y\n---\n## Goals\n- a\n## Pains\n- b\n' });
  const m = validate(loadContext(d), { today: TODAY }).findings.filter((f) => f.rule === 'PMD007').map((f) => f.message).join(' ');
  assert.match(m, /does not match the file name x\.md/);
  assert.match(m, /Two personas use the id "store-owner"/);
});
test('PMD008 duplicate metric ids', () => {
  const d = tmpEmpty();
  put(d, { 'product/product.md': '---\nname: X\n---\n', 'product/metrics.yaml': 'updated: 2026-12-01\nnorth_star:\n  id: a\n  name: A\n  definition: d\nmetrics:\n  - id: a\n    name: B\n    definition: e\n' });
  assert.ok(validate(loadContext(d), { today: TODAY }).findings.some((f) => f.rule === 'PMD008' && /used twice/.test(f.message)));
});
test('PMD010 stale and future dates, staleDays configurable', () => {
  const d = tmpExample();
  const v = validate(loadContext(d), { today: '2027-09-01' });
  assert.ok(v.findings.some((f) => f.rule === 'PMD010' && /days ago/.test(f.message)));
  assert.ok(!validate(loadContext(d), { today: '2027-09-01', staleDays: 1000 }).findings.some((f) => f.rule === 'PMD010'));
  assert.ok(validate(loadContext(d), { today: '2026-01-01' }).findings.some((f) => /future/.test(f.message)));
});
test('PMD011 template text', () => {
  const d = tmpExample();
  put(d, { 'product/strategy.md': '---\nhorizon: H\nupdated: 2026-12-01\n---\n## Vision\nTODO: write it\n## Bets\n- **A**: b (metric: drops-per-run)\n' });
  assert.ok(validate(loadContext(d), { today: TODAY }).findings.some((f) => f.rule === 'PMD011' && f.file.endsWith('strategy.md')));
});
test('PMD012 decision numbering and broken supersede links', () => {
  const d = tmpExample();
  put(d, { 'product/decisions/0005-x.md': '---\nid: 6\ntitle: T\nstatus: accepted\ndate: 2026-12-01\nsupersedes: [42]\n---\n## Context\nc\n## Decision\nd\n', 'product/decisions/notes.md': '---\nid: 1\ntitle: T\nstatus: accepted\ndate: 2026-12-01\n---\n' });
  const m = validate(loadContext(d), { today: TODAY }).findings.filter((f) => f.rule === 'PMD012').map((f) => f.message).join(' ');
  assert.match(m, /does not match the file prefix 0005/);
  assert.match(m, /four-digit/);
  assert.match(m, /decision 42/);
  assert.match(m, /also used by/);
});
test('rules can be switched off or re-graded by id or name', () => {
  const v = validate(loadContext(EXAMPLE), { today: TODAY, rules: { PMD008: 'warning', 'owner-role': 'off' } });
  assert.equal(v.errors, 0);
  assert.ok(!ids(v).includes('PMD013'));
});
