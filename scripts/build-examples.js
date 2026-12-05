#!/usr/bin/env node
// Regenerates committed outputs: examples/*/output, examples/starter/product and schema/. `npm run examples`
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadContext } from '../src/load.js';
import { buildReport } from '../src/report.js';
import { templates, defaults } from '../src/init.js';
import { schemas } from '../src/schema.js';
import { toHtml, toSvg, toTerminal, validateTerminal, toMarkdown, toSarif, toJson, badge } from '../src/render/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TODAY = '2026-12-05';

/**
 * @param {{write?: boolean}} [o]
 * @returns {{path: string, content: string}[]}
 */
export function buildExamples(o = {}) {
  /** @type {{path: string, content: string}[]} */ const out = [];
  const add = (/** @type {string} */ path, /** @type {string} */ content) => out.push({ path, content: content.endsWith('\n') ? content : content + '\n' });

  for (const [k, v] of Object.entries(schemas())) add(`schema/${k}.schema.json`, JSON.stringify(v, null, 2));

  const starter = defaults('starter', TODAY, { name: 'Lumen Notes', oneLiner: 'Shared visit notes for small physiotherapy clinics.', stage: 'discovery', owner: 'PM', personas: ['clinic-owner', 'physio'] });
  for (const f of templates(starter)) add(`examples/starter/product/${f.path}`, f.content);

  const p = buildReport(loadContext(join(ROOT, 'examples/parcelpoint'), 'product'), { today: TODAY });
  const P = 'examples/parcelpoint/output';
  add(`${P}/report.html`, toHtml(p));
  add(`${P}/card.svg`, toSvg(p));
  add(`${P}/report.md`, toMarkdown(p));
  add(`${P}/report.json`, JSON.stringify(toJson(p), null, 2));
  add(`${P}/report.txt`, toTerminal(p));
  add(`${P}/validate.txt`, validateTerminal(p));
  add(`${P}/validate.sarif`, JSON.stringify(toSarif(p.validation), null, 2));
  add(`${P}/context.md`, p.bundle.text);
  add(`${P}/badge.json`, JSON.stringify(badge(p).endpoint, null, 2));

  if (o.write) {
    rmSync(join(ROOT, 'examples/starter/product'), { recursive: true, force: true });
    for (const f of out) {
      mkdirSync(dirname(join(ROOT, f.path)), { recursive: true });
      writeFileSync(join(ROOT, f.path), f.content);
    }
    // the starter report reads the files just written
    const s = buildReport(loadContext(join(ROOT, 'examples/starter'), 'product'), { today: TODAY });
    const S = 'examples/starter/output';
    mkdirSync(join(ROOT, S), { recursive: true });
    writeFileSync(join(ROOT, S, 'report.html'), toHtml(s));
    writeFileSync(join(ROOT, S, 'card.svg'), toSvg(s));
    writeFileSync(join(ROOT, S, 'report.txt'), toTerminal(s));
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const files = buildExamples({ write: true });
  process.stdout.write(`Wrote ${files.length + 3} example files.\n`);
}
