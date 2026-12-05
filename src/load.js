// Load a /product/ folder into a typed context. Every file is untrusted: sizes and counts are capped,
// paths never leave the folder, and parsing never executes anything.
import { existsSync, readdirSync, readFileSync, statSync, lstatSync } from 'node:fs';
import { join, relative, basename } from 'node:path';
import { parseFrontMatter } from './frontmatter.js';
import { parseYaml } from './yaml.js';
import { MAX_FILES, MAX_INPUT_BYTES } from './util.js';
import { PRODUCT, PERSONA, STRATEGY, DECISION } from './spec.js';

/**
 * @typedef {object} Section
 * @property {string} heading   heading as written
 * @property {string} text      body text under it
 * @property {number} line      1-based line of the heading
 * @typedef {object} Doc
 * @property {string} kind
 * @property {string} file      path relative to the working directory, with forward slashes
 * @property {boolean} exists
 * @property {Record<string, any>} data
 * @property {Record<string, number>} keyLines
 * @property {string} body
 * @property {string} title     first "# " heading, if any
 * @property {Section[]} sections
 * @property {string} text
 * @property {string|null} error
 * @property {number} errorLine
 * @typedef {object} Context
 * @property {string} root      working directory
 * @property {string} dir       product folder, absolute
 * @property {string} rel       product folder relative to root
 * @property {boolean} found    the folder exists
 * @property {Doc} product
 * @property {Doc[]} personas
 * @property {Doc} strategy
 * @property {Doc} metrics
 * @property {Doc[]} decisions
 * @property {string[]} skipped  files ignored (too large, symlinks, too many)
 */

/**
 * @param {string} p
 */
const fwd = (p) => p.split('\\').join('/');

/**
 * Read a file if it is a regular file under the cap.
 * @param {string} abs
 * @param {string[]} skipped
 * @param {string} rel
 * @returns {string|null}
 */
function readSafe(abs, skipped, rel) {
  if (!existsSync(abs)) return null;
  const st = lstatSync(abs);
  if (st.isSymbolicLink() || !st.isFile()) {
    skipped.push(`${rel} (not a regular file)`);
    return null;
  }
  if (st.size > MAX_INPUT_BYTES) {
    skipped.push(`${rel} (larger than ${MAX_INPUT_BYTES} bytes)`);
    return null;
  }
  return readFileSync(abs, 'utf8');
}

/**
 * Split a Markdown body into "## " sections.
 * @param {string} body
 * @param {number} firstLine line number of the first body line
 * @returns {{title: string, sections: Section[]}}
 */
export function sections(body, firstLine = 1) {
  /** @type {Section[]} */ const out = [];
  let title = '';
  /** @type {Section|null} */ let cur = null;
  let fence = false;
  body.split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    if (!fence) {
      const h1 = /^#\s+(.+?)\s*#*\s*$/.exec(line);
      if (h1 && !title && !cur) {
        title = h1[1];
        return;
      }
      const h2 = /^##\s+(.+?)\s*#*\s*$/.exec(line);
      if (h2) {
        cur = { heading: h2[1], text: '', line: firstLine + i };
        out.push(cur);
        return;
      }
    }
    if (cur) cur.text += `${line}\n`;
  });
  for (const s of out) s.text = s.text.trim();
  return { title, sections: out };
}

/**
 * @param {string} kind
 * @param {string} file
 * @returns {Doc}
 */
function missing(kind, file) {
  return { kind, file, exists: false, data: {}, keyLines: {}, body: '', title: '', sections: [], text: '', error: null, errorLine: 0 };
}

/**
 * Parse a Markdown context file (front matter + sections).
 * @param {string} kind
 * @param {string} file
 * @param {string} text
 * @returns {Doc}
 */
export function parseDoc(kind, file, text) {
  const fm = parseFrontMatter(text);
  const { title, sections: secs } = sections(fm.body, fm.data ? fm.bodyLine : 1);
  return { kind, file, exists: true, data: fm.data ?? {}, keyLines: fm.keyLines, body: fm.body, title, sections: secs, text, error: fm.error, errorLine: fm.error && fm.data === null ? 1 : 1 };
}

/**
 * Parse metrics.yaml.
 * @param {string} file
 * @param {string} text
 * @returns {Doc}
 */
export function parseMetrics(file, text) {
  const y = parseYaml(text);
  const data = y.data && typeof y.data === 'object' && !Array.isArray(y.data) ? y.data : {};
  const error = y.error ?? (y.data !== null && (typeof y.data !== 'object' || Array.isArray(y.data)) ? 'metrics.yaml must be a map at the top level' : null);
  return { kind: 'metrics', file, exists: true, data, keyLines: y.lines, body: '', title: '', sections: [], text, error, errorLine: y.errorLine || 1 };
}

/**
 * List Markdown files in a sub-folder, sorted, capped.
 * @param {string} abs
 * @param {string[]} skipped
 * @param {string} rel
 */
function mdFiles(abs, skipped, rel) {
  if (!existsSync(abs) || !statSync(abs).isDirectory()) return [];
  const names = readdirSync(abs)
    .filter((n) => n.toLowerCase().endsWith('.md') && n.toLowerCase() !== 'readme.md' && !n.startsWith('.'))
    .sort();
  if (names.length > MAX_FILES) skipped.push(`${rel} (only the first ${MAX_FILES} files were read)`);
  return names.slice(0, MAX_FILES);
}

/**
 * Load the product context folder.
 * @param {string} [root]  working directory
 * @param {string} [dir]   product folder relative to root (default "product")
 * @returns {Context}
 */
export function loadContext(root = process.cwd(), dir = 'product') {
  const abs = join(root, dir);
  const rel = fwd(relative(root, abs) || '.');
  const found = existsSync(abs) && statSync(abs).isDirectory();
  /** @type {string[]} */ const skipped = [];
  const f = (/** @type {string} */ p) => `${rel}/${p}`;

  const pText = found ? readSafe(join(abs, PRODUCT.path), skipped, f(PRODUCT.path)) : null;
  const product = pText === null ? missing('product', f(PRODUCT.path)) : parseDoc('product', f(PRODUCT.path), pText);

  const sText = found ? readSafe(join(abs, STRATEGY.path), skipped, f(STRATEGY.path)) : null;
  const strategy = sText === null ? missing('strategy', f(STRATEGY.path)) : parseDoc('strategy', f(STRATEGY.path), sText);

  let mFile = 'metrics.yaml';
  if (found && !existsSync(join(abs, mFile)) && existsSync(join(abs, 'metrics.yml'))) mFile = 'metrics.yml';
  const mText = found ? readSafe(join(abs, mFile), skipped, f(mFile)) : null;
  const metrics = mText === null ? missing('metrics', f('metrics.yaml')) : parseMetrics(f(mFile), mText);

  /** @type {Doc[]} */ const personas = [];
  for (const n of found ? mdFiles(join(abs, 'personas'), skipped, f('personas')) : []) {
    const t = readSafe(join(abs, 'personas', n), skipped, f(`personas/${n}`));
    if (t !== null) personas.push(parseDoc(PERSONA.kind, f(`personas/${n}`), t));
  }
  /** @type {Doc[]} */ const decisions = [];
  for (const n of found ? mdFiles(join(abs, 'decisions'), skipped, f('decisions')) : []) {
    const t = readSafe(join(abs, 'decisions', n), skipped, f(`decisions/${n}`));
    if (t !== null) decisions.push(parseDoc(DECISION.kind, f(`decisions/${n}`), t));
  }
  return { root, dir: abs, rel, found, product, personas, strategy, metrics, decisions, skipped };
}

/**
 * Find a section by spec heading or alias (case-insensitive).
 * @param {Doc} doc
 * @param {import('./spec.js').SectionSpec} spec
 */
export function findSection(doc, spec) {
  const names = [spec.heading, ...(spec.aliases ?? [])].map((s) => s.toLowerCase());
  return doc.sections.find((s) => names.includes(s.heading.toLowerCase().replace(/[:.]$/, '')));
}

/**
 * Persona id: front matter id, else the file name.
 * @param {Doc} doc
 */
export function personaId(doc) {
  const id = doc.data.id;
  return typeof id === 'string' && id ? id : basename(doc.file, '.md');
}

/**
 * Bullet items of a section ("- " or "* " or "1. ").
 * @param {string} text
 */
export function bullets(text) {
  return String(text ?? '')
    .split('\n')
    .map((l) => /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(l)?.[1]?.trim())
    .filter((x) => !!x)
    .map((x) => /** @type {string} */ (x));
}

/**
 * Parse strategy bets: "- **Name**: why. (metric: id)" or "- Name: why".
 * @param {Doc} strategy
 * @returns {{name: string, text: string, metric: string|null}[]}
 */
export function bets(strategy) {
  const s = findSection(strategy, STRATEGY.sections[1]);
  if (!s) return [];
  return bullets(s.text).map((b) => {
    const metric = /\(\s*metric:\s*([a-z0-9][a-z0-9-]*)\s*\)/i.exec(b)?.[1] ?? null;
    const clean = b.replace(/\(\s*metric:[^)]*\)/i, '').trim();
    const m = /^\*\*(.+?)\*\*[:.]?\s*(.*)$/.exec(clean) ?? /^([^:]{2,80}):\s+(.*)$/.exec(clean);
    return { name: (m ? m[1] : clean).trim(), text: (m ? m[2] : '').trim(), metric };
  });
}
