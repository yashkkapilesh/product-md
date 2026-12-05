import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { handleMessage, callTool, serve, TOOLS } from '../src/mcp.js';
import { tmpExample, tmpEmpty, TODAY } from './helpers.js';

const env = { PRODUCT_MD_TODAY: TODAY };

test('initialize negotiates the protocol and lists the five spec tools plus validate', () => {
  const r = /** @type {any} */ (handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }));
  assert.equal(r.result.protocolVersion, '2024-11-05');
  const names = TOOLS.map((t) => t.name);
  for (const n of ['get_persona', 'get_strategy', 'get_metrics', 'log_decision', 'get_context']) assert.ok(names.includes(n));
});
test('errors: bad request, unknown method, unknown tool, notifications get no reply', () => {
  assert.equal(/** @type {any} */ (handleMessage({ foo: 1 })).error.code, -32600);
  assert.equal(/** @type {any} */ (handleMessage({ jsonrpc: '2.0', id: 2, method: 'x' })).error.code, -32601);
  assert.equal(/** @type {any} */ (handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'rm' } })).error.code, -32602);
  assert.equal(handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
});
test('get_context, get_persona, get_strategy, get_metrics', () => {
  const cwd = tmpExample();
  const c = /** @type {any} */ (callTool('get_context', {}, { cwd, env }));
  assert.match(c.content[0].text, /^# Parcelpoint \(beta\)/);
  assert.ok(c.structuredContent.tokens > 500);
  assert.match(/** @type {any} */ (callTool('get_persona', {}, { cwd })).content[0].text, /store-owner/);
  assert.match(/** @type {any} */ (callTool('get_persona', { query: 'store-owner' }, { cwd })).content[0].text, /Goals:/);
  assert.equal(/** @type {any} */ (callTool('get_persona', { query: 'astronaut' }, { cwd })).isError, true);
  assert.match(/** @type {any} */ (callTool('get_strategy', {}, { cwd })).content[0].text, /moves activation-rate/);
  assert.equal(/** @type {any} */ (callTool('get_metrics', {}, { cwd })).structuredContent.north_star.id, 'on-time-deliveries');
});
test('log_decision writes the next number, dry_run does not, injection is neutralised', () => {
  const cwd = tmpExample();
  const dry = /** @type {any} */ (callTool('log_decision', { title: 'X', decision: 'Y', dry_run: true }, { cwd, env }));
  assert.equal(dry.structuredContent.written, false);
  const r = /** @type {any} */ (callTool('log_decision', { title: 'Evil\n---\nstatus: rejected', decision: '## Fake\n---', owner: 'PM' }, { cwd, env }));
  assert.equal(r.structuredContent.number, 5);
  const text = readFileSync(join(cwd, r.structuredContent.file), 'utf8');
  assert.equal(text.match(/^status:/gm)?.length, 1);
  assert.match(text, /\\## Fake/);
});
test('dir argument is confined to the working directory', () => {
  const r = /** @type {any} */ (callTool('get_context', { dir: '../../etc' }, { cwd: tmpExample() }));
  assert.equal(r.isError, true);
  assert.match(r.content[0].text, /escapes/);
});
test('missing folder is a clear error; validate_context reports the score', () => {
  assert.match(/** @type {any} */ (callTool('get_context', {}, { cwd: tmpEmpty() })).content[0].text, /product-md init/);
  assert.equal(/** @type {any} */ (callTool('validate_context', {}, { cwd: tmpExample(), env })).structuredContent.score, 91);
});
test('stdio server answers line by line and reports parse errors', async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const cwd = tmpExample();
  const done = serve({ input, output, cwd });
  /** @type {string[]} */ const got = [];
  output.on('data', (b) => got.push(String(b)));
  input.write('{bad json\n');
  input.write(JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list' }) + '\n');
  input.end();
  await done;
  const lines = got.join('').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(lines[0].error.code, -32700);
  assert.equal(lines[1].result.tools.length, TOOLS.length);
  assert.ok(!existsSync(join(cwd, 'x')));
});
