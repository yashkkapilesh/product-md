import { test } from 'node:test';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { loadContext } from '../src/load.js';
import { validate } from '../src/validate.js';
import { score } from '../src/score.js';
import { looksLikePerson, fieldProblem, isPlaceholder, asNumber } from '../src/fields.js';
import { PRODUCT } from '../src/spec.js';
import { EXAMPLE, TODAY, tmpEmpty, tmpExample, put } from './helpers.js';

const run = (/** @type {string} */ root) => {
  const ctx = loadContext(root);
  return score(ctx, validate(ctx, { today: TODAY }));
};

test('example scores 91 and is not ready because of one error', () => {
  const s = run(EXAMPLE);
  assert.equal(s.score, 91);
  assert.equal(s.ready, false);
  assert.equal(s.filed, 6);
  assert.equal(s.missing, 1);
  assert.equal(s.parts.reduce((a, p) => a + p.weight, 0), 100);
});
test('fixing the error makes it ready', () => {
  const d = tmpExample();
  const p = `${d}/product/metrics.yaml`;
  writeFileSync(p, readFileSync(p, 'utf8').replace('Checkout_Coverage', 'checkout-coverage'));
  const s = run(d);
  assert.equal(s.ready, true);
  assert.ok(s.score >= 80);
});
test('persona cards follow the product.md order and missing ones are listed', () => {
  const titles = run(EXAMPLE).cards.map((c) => `${c.kind}:${c.filed}`);
  assert.deepEqual(titles, ['product:true', 'strategy:true', 'metrics:true', 'persona:true', 'persona:true', 'persona:false', 'decisions:true']);
  assert.equal(run(EXAMPLE).cards[3].title, 'Independent store owner');
});
test('empty folder scores 0', () => {
  assert.equal(run(tmpEmpty()).score, 0);
});
test('template text counts as blank', () => {
  const d = tmpEmpty();
  put(d, { 'product/product.md': '---\nname: X\none_liner: "TODO: say it"\nstage: beta\nowner: PM\nupdated: 2026-12-01\n---\n' });
  const c = run(d).cards[0];
  assert.equal(c.slots.find((s) => s.label === 'One-liner')?.note, 'template text');
});
test('metrics card uses partial fills', () => {
  const m = run(EXAMPLE).cards.find((c) => c.kind === 'metrics');
  assert.equal(m?.slots.find((s) => s.label === 'Targets')?.fill, 0.75);
  assert.equal(m?.slots.find((s) => s.label === 'Current')?.value, '18,400 deliveries/week');
});
test('field helpers', () => {
  assert.ok(looksLikePerson('Maya Okafor'));
  assert.ok(looksLikePerson('a@b.co'));
  assert.ok(!looksLikePerson('Group PM'));
  assert.ok(!looksLikePerson('Head of Product'));
  assert.equal(fieldProblem(PRODUCT.fields[2], 'BETA'), null);
  assert.equal(fieldProblem(PRODUCT.fields[0], ''), 'blank');
  assert.ok(isPlaceholder('<fill in the name>'));
  assert.equal(asNumber('18,400'), 18400);
  assert.equal(asNumber('41%'), 41);
});
