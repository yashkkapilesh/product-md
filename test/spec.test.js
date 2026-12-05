import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { schemas } from '../src/schema.js';
import { KINDS } from '../src/spec.js';
import { buildExamples } from '../scripts/build-examples.js';
import { contextBundle } from '../src/context.js';
import { loadContext, bets, sections } from '../src/load.js';
import { templates, defaults } from '../src/init.js';
import { parseFrontMatter } from '../src/frontmatter.js';
import { ROOT, EXAMPLE } from './helpers.js';

test('committed schemas and example outputs are up to date', () => {
  for (const f of buildExamples()) assert.equal(readFileSync(join(ROOT, f.path), 'utf8'), f.content, `${f.path} is stale: run npm run examples`);
});
test('schemas list the same required fields as the spec', () => {
  const s = schemas();
  for (const k of KINDS.filter((x) => x.kind !== 'metrics')) assert.deepEqual(s[k.kind].required, k.fields.filter((f) => f.level === 'required').map((f) => f.key));
  assert.deepEqual(s.metrics.required, ['updated', 'north_star']);
});
test('SPEC.md documents every field and section', () => {
  const spec = readFileSync(join(ROOT, 'SPEC.md'), 'utf8');
  for (const k of KINDS) {
    for (const f of k.fields) assert.ok(spec.includes(`\`${f.key}\``), `${k.kind}.${f.key}`);
    for (const s of k.sections) assert.ok(spec.includes(`## ${s.heading}`), `${k.kind} ## ${s.heading}`);
  }
});
test('init templates parse cleanly', () => {
  for (const f of templates(defaults('x', '2026-12-05'))) if (f.path.endsWith('.md')) assert.equal(parseFrontMatter(f.content).error, null, f.path);
});
test('bets parse names and metric ids', () => {
  const b = bets(loadContext(EXAMPLE).strategy);
  assert.equal(b.length, 4);
  assert.deepEqual(b[0], { name: 'Self-serve onboarding', text: 'a store goes live in a day without a call with us, because sales-led onboarding caps us at 30 new stores a month.', metric: 'activation-rate' });
  assert.equal(b[2].metric, null);
});
test('sections ignore headings inside code fences', () => {
  const r = sections('# T\n## A\n```\n## not\n```\n## B\nx\n');
  assert.deepEqual(r.sections.map((s) => s.heading), ['A', 'B']);
});
test('context bundle is deterministic and respects maxChars', () => {
  const ctx = loadContext(EXAMPLE);
  assert.equal(contextBundle(ctx).text, contextBundle(ctx).text);
  const short = contextBundle(ctx, { maxChars: 800 });
  assert.ok(short.truncated && short.text.length < 820);
});
