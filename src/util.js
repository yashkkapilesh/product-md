// Small shared helpers. No dependencies.
import { resolve, relative, isAbsolute, sep } from 'node:path';

/** Maximum size of any single input file we accept (bytes). Inputs are untrusted. */
export const MAX_INPUT_BYTES = 1024 * 1024;
/** Maximum number of files read from one folder (personas/, decisions/). */
export const MAX_FILES = 500;

/**
 * Escape text for HTML/SVG/XML output.
 * @param {unknown} s
 * @returns {string}
 */
export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Make text safe for one Markdown table cell or line.
 * @param {unknown} s
 */
export function mdCell(s) {
  return String(s ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\|/g, '\\|')
    .replace(/<(?=[a-zA-Z!/?])/g, '&lt;')
    .trim();
}

/**
 * kebab-case ASCII slug.
 * @param {string} text
 * @param {number} [max]
 */
export function slugify(text, max = 56) {
  const s = String(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (s.length <= max) return s || 'untitled';
  const cut = s.slice(0, max);
  const i = cut.lastIndexOf('-');
  return (i > 12 ? cut.slice(0, i) : cut).replace(/-+$/, '');
}

/**
 * Is this a real calendar date in YYYY-MM-DD form?
 * @param {unknown} s
 */
export function isIsoDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/**
 * Whole days from a to b (YYYY-MM-DD).
 * @param {string} a
 * @param {string} b
 */
export function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/**
 * Today as YYYY-MM-DD; PRODUCT_MD_TODAY pins it for reproducible output.
 * @param {Record<string, string|undefined>} [env]
 */
export function today(env = process.env) {
  const fixed = env.PRODUCT_MD_TODAY;
  if (fixed && isIsoDate(fixed)) return fixed;
  return new Date().toISOString().slice(0, 10);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "3 Nov 2026" from YYYY-MM-DD.
 * @param {string} iso
 */
export function prettyDate(iso) {
  if (!isIsoDate(iso)) return String(iso ?? '');
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/**
 * Plural helper.
 * @param {number} n
 * @param {string} one
 * @param {string} [many]
 */
export function pl(n, one, many) {
  return n === 1 ? one : (many ?? `${one}s`);
}

/**
 * Upper-case the first character.
 * @param {string} s
 */
export function ucfirst(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/**
 * Resolve `p` inside `root` and refuse anything that escapes it (../, absolute paths, encoded tricks
 * are already decoded by the caller). Returns the absolute path.
 * @param {string} root
 * @param {string} p
 */
export function confined(root, p) {
  const base = resolve(root);
  const full = resolve(base, String(p ?? ''));
  const rel = relative(base, full);
  if (rel === '') return full;
  if (rel.startsWith('..') || isAbsolute(rel) || rel.split(sep).includes('..')) throw new Error(`path escapes the working directory: ${p}`);
  return full;
}

/**
 * Flatten whitespace and cut to n characters with an ellipsis.
 * @param {unknown} s
 * @param {number} n
 */
export function clipText(s, n) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : t.slice(0, Math.max(0, n - 1)).replace(/[\s,.;:-]+$/, '') + '…';
}
