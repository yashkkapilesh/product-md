import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { main, parseArgs } from '../src/cli.js';
import { io, tmpEmpty, tmpExample } from './helpers.js';

test('parseArgs handles flags, = and -o', () => {
  const r = parseArgs(['report', '--format=html', '-o', 'x.html', '--badge', '--dir', 'p']);
  assert.deepEqual(r.pos, ['report']);
  assert.deepEqual(r.flags, { format: 'html', out: 'x.html', badge: true, dir: 'p' });
  assert.throws(() => parseArgs(['--dir']));
});
test('help, version and unknown command exit codes', async () => {
  const a = io(tmpEmpty());
  assert.equal(await main(['--help'], a.opts), 0);
  assert.match(a.out.join(''), /product-md init/);
  assert.equal(await main(['-v'], a.opts), 0);
  assert.equal(await main(['nope'], a.opts), 2);
});
test('init --yes scaffolds and never overwrites', async () => {
  const d = tmpEmpty();
  const a = io(d);
  assert.equal(await main(['init', '--yes', '--name', 'Acme', '--personas', 'buyer,user'], a.opts), 0);
  assert.ok(existsSync(join(d, 'product/personas/buyer.md')));
  assert.match(readFileSync(join(d, 'product/product.md'), 'utf8'), /name: Acme/);
  const b = io(d);
  await main(['init', '--yes'], b.opts);
  assert.match(b.out.join(''), /kept/);
});
test('init interactive reads answers from input', async () => {
  const d = tmpEmpty();
  const a = io(d);
  const input = Readable.from(['Lumen\nNotes for clinics\nbeta\nHead of Product\nowner, physio\n']);
  assert.equal(await main(['init', '--only', 'product,personas'], { ...a.opts, input }), 0);
  const p = readFileSync(join(d, 'product/product.md'), 'utf8');
  assert.match(p, /one_liner: Notes for clinics/);
  assert.match(p, /stage: beta/);
  assert.deepEqual(readdirSync(join(d, 'product/personas')).sort(), ['owner.md', 'physio.md']);
  assert.ok(!existsSync(join(d, 'product/metrics.yaml')));
});
test('init --only rejects unknown parts', async () => {
  assert.equal(await main(['init', '--yes', '--only', 'roadmap'], io(tmpEmpty()).opts), 2);
});
test('validate exits 1 on errors, 0 when re-graded, honours --fail-under and --max-warnings', async () => {
  const d = tmpExample();
  assert.equal(await main(['validate'], io(d).opts), 1);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(join(d, '.product-md.json'), JSON.stringify({ rules: { PMD008: 'off' } }));
  assert.equal(await main(['validate'], io(d).opts), 0);
  assert.equal(await main(['validate', '--fail-under', '95'], io(d).opts), 1);
  assert.equal(await main(['validate', '--max-warnings', '2'], io(d).opts), 1);
});
test('validate formats: json, sarif, md', async () => {
  const d = tmpExample();
  const a = io(d);
  await main(['validate', '--format', 'json'], a.opts);
  const j = JSON.parse(a.out.join(''));
  assert.equal(j.score, 91);
  const b = io(d);
  await main(['validate', '--format', 'sarif'], b.opts);
  assert.equal(JSON.parse(b.out.join('')).runs[0].results.length, 9);
  const c = io(d);
  await main(['validate', '--format', 'md'], c.opts);
  assert.match(c.out.join(''), /\| Card \| File/);
});
test('validate --llm --dry-run prints exactly what would be sent, sends nothing', async () => {
  const a = io(tmpExample());
  await main(['validate', '--llm', '--dry-run'], { ...a.opts, fetchImpl: () => { throw new Error('network'); } });
  assert.match(a.out.join(''), /exactly what would be sent/);
  assert.match(a.out.join(''), /One-liner: Delivery slots/);
});
test('report writes html, card and badge', async () => {
  const d = tmpExample();
  const a = io(d);
  assert.equal(await main(['report', '-o', 'out/r.html', '--card', 'out/c.svg', '--badge'], a.opts), 0);
  assert.match(readFileSync(join(d, 'out/r.html'), 'utf8'), /^<!DOCTYPE html>/);
  assert.match(readFileSync(join(d, 'out/c.svg'), 'utf8'), /width="1200" height="630"/);
  assert.match(a.out.join(''), /img\.shields\.io\/badge\/product\.md-91%2F100-B3261E/);
});
test('context, get and log-decision', async () => {
  const d = tmpExample();
  const a = io(d);
  await main(['context', '--include', 'metrics'], a.opts);
  assert.match(a.out.join(''), /North star: On-time deliveries per week/);
  const b = io(d);
  await main(['get', 'persona', 'operations'], b.opts);
  assert.match(b.out.join(''), /Operations manager/);
  const c = io(d);
  assert.equal(await main(['log-decision', 'Launch', 'in', 'Ireland', '--decision', 'Go.', '--owner', 'PM'], c.opts), 0);
  assert.ok(existsSync(join(d, 'product/decisions/0005-launch-in-ireland.md')));
});
test('--dir cannot escape the working directory', async () => {
  const a = io(tmpExample());
  assert.equal(await main(['validate', '--dir', '../..'], a.opts), 2);
  assert.match(a.err.join(''), /escapes/);
});
test('demo runs keyless on the bundled example', async () => {
  const a = io(tmpEmpty());
  assert.equal(await main(['demo'], a.opts), 0);
  assert.match(a.out.join(''), /One error from product\.md-ready/);
});
