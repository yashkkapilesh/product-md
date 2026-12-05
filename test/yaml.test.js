import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseYaml, yamlQuote } from '../src/yaml.js';

test('parses maps, nested maps and lists of maps', () => {
  const r = parseYaml('updated: 2026-11-30\nnorth_star:\n  id: a\n  current: 18400\nmetrics:\n  - id: b\n    unit: "%"\n  - id: c\n');
  assert.equal(r.error, null);
  assert.deepEqual(r.data, { updated: '2026-11-30', north_star: { id: 'a', current: 18400 }, metrics: [{ id: 'b', unit: '%' }, { id: 'c' }] });
  assert.equal(r.lines['metrics[1].id'], 8);
});
test('comments, inline lists, booleans and null', () => {
  const r = parseYaml('# c\na: [x, "y, z"] # tail\nb: true\nc:\nd: ~\n');
  assert.deepEqual(r.data, { a: ['x', 'y, z'], b: true, c: null, d: null });
});
test('lists of scalars at the same indent as the key', () => {
  assert.deepEqual(parseYaml('tags:\n- a\n- b\n').data, { tags: ['a', 'b'] });
});
test('refuses anchors, multi-line scalars, tabs and duplicate keys with a line', () => {
  assert.match(parseYaml('a: &x 1\n').error ?? '', /anchors/);
  assert.match(parseYaml('a: |\n  text\n').error ?? '', /multi-line/);
  assert.match(parseYaml('a:\n\tb: 1\n').error ?? '', /tabs/);
  const d = parseYaml('a: 1\na: 2\n');
  assert.match(d.error ?? '', /duplicate/);
  assert.equal(d.errorLine, 2);
});
test('blocks prototype pollution keys', () => {
  assert.match(parseYaml('__proto__:\n  x: 1\n').error ?? '', /not allowed/);
  assert.equal(/** @type {any} */ ({}).x, undefined);
});
test('bad indentation is an error, not a guess', () => {
  assert.ok(parseYaml('a: 1\n   b: 2\n').error);
});
test('yamlQuote quotes what plain YAML would misread', () => {
  assert.equal(yamlQuote('plain words'), 'plain words');
  assert.equal(yamlQuote('true'), '"true"');
  assert.equal(yamlQuote('a: b'), '"a: b"');
  assert.equal(yamlQuote('say "hi"'), '"say \\"hi\\""');
});
