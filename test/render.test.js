import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { reportFor } from '../src/report.js';
import { toHtml, toSvg, toTerminal, toMarkdown, badge, CSP } from '../src/render/index.js';
import { cardText, drawerOrder, frontSlots } from '../src/render/card.js';
import { fit, truncate, truncateMono, textWidth } from '../src/render/text.js';
import { EXAMPLE, TODAY, tmpExample, put } from './helpers.js';

const rep = reportFor(EXAMPLE, 'product', { today: TODAY });

test('finding and figures', () => {
  assert.equal(rep.finding, 'One error from product.md-ready');
  assert.deepEqual(rep.figures.map((f) => f.value), ['91', '6/7', '4', '1', '8']);
});
test('html is self-contained with strict CSP, fonts embedded, dark mode', () => {
  const h = toHtml(rep);
  assert.ok(h.includes(`content="${CSP}"`));
  assert.ok(!/<script|https?:\/\/(?!github)/i.test(h.replace(/github\.com\/yashkkapilesh/g, '').replace(/https:\/\/(docs\.)?parcelpoint\.example/g, '')));
  assert.match(h, /font\/woff2;base64/);
  assert.match(h, /prefers-color-scheme: dark/);
  assert.match(h, /data-theme="dark"/);
  assert.match(h, /Part of the PM tools family/);
});
test('user text is escaped in html and svg', () => {
  const d = tmpExample();
  put(d, { 'product/product.md': '---\nname: "<script>alert(1)</script>"\none_liner: "a & b"\nstage: beta\nowner: PM\nupdated: 2026-12-01\n---\n## Problem\n<img src=x onerror=alert(1)>\n' });
  const r = reportFor(d, 'product', { today: TODAY });
  for (const out of [toHtml(r), toSvg(r)]) {
    assert.ok(!out.includes('<script>alert'));
    assert.ok(!out.includes('<img src=x'));
  }
  assert.ok(toHtml(r).includes('&lt;script&gt;'));
});
test('svg card is 1200x630 with a full-bleed field', () => {
  const s = toSvg(rep);
  assert.match(s, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1200" height="630" viewBox="0 0 1200 630"/);
  assert.match(s, /<rect width="1200" height="630" fill="#3B5B7A"\/>/);
});
test('card headline fits two lines inside its column', () => {
  const t = cardText({ ...rep, finding: 'An extraordinarily long finding about the product context folder that keeps going and going forever' });
  assert.ok(t.head.lines.length <= 2);
  for (const l of t.head.lines) assert.ok(textWidth(l, t.head.size, 800) <= t.colW + 0.5);
});
test('drawer puts product at the front and caps the stack', () => {
  const many = [...rep.score.cards, ...rep.score.cards];
  const d = drawerOrder(many, 8);
  assert.equal(d.cards.length, 8);
  assert.equal(d.cards[7].kind, 'product');
  assert.equal(d.hidden, many.filter((c) => c.kind !== 'product').length - 7);
});
test('front card keeps blanks visible', () => {
  const slots = [1, 1, 1, 1, 1, 0, 0].map((fill, i) => ({ label: `s${i}`, value: '', fill }));
  const f = frontSlots(slots, 4);
  assert.equal(f.length, 4);
  assert.equal(f.filter((s) => s.fill === 0).length, 2);
});
test('text helpers truncate with an ellipsis', () => {
  assert.ok(truncate('a'.repeat(200), 100, 16).endsWith('…'));
  assert.equal(truncateMono('abcdefghij', 60, 10), 'abcdefghij');
  assert.equal([...truncateMono('abcdefghijk', 60, 10)].length, 10);
  assert.ok(fit('short', { maxWidth: 500, max: 60, min: 40 }).size === 60);
});
test('terminal output fits 80 columns and has no colour codes when off', () => {
  const t = toTerminal(rep, { color: false });
  for (const l of t.split('\n')) assert.ok([...l].length <= 80, l);
  assert.ok(!t.includes('\x1b['));
  assert.ok(toTerminal(rep, { color: true }).includes('\x1b['));
});
test('markdown escapes pipes and badge colour follows readiness', () => {
  assert.match(toMarkdown(rep), /\| Card \| File/);
  assert.equal(badge(rep).color, 'B3261E');
  assert.equal(badge({ ...rep, score: { ...rep.score, ready: true } }).color, '3B5B7A');
});
test('no-folder report still renders', () => {
  const r = reportFor(join(EXAMPLE, 'nothing'), 'product', { today: TODAY });
  assert.equal(r.finding, 'No product context filed yet');
  assert.match(toHtml(r), /Not filed/);
});
