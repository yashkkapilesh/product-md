import { mkdtempSync, cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const EXAMPLE = join(ROOT, 'examples', 'parcelpoint');
export const TODAY = '2026-12-05';

/** Temp dir with a copy of the example product/ folder. */
export function tmpExample() {
  const dir = mkdtempSync(join(tmpdir(), 'product-md-test-'));
  cpSync(join(EXAMPLE, 'product'), join(dir, 'product'), { recursive: true });
  return dir;
}

/** Empty temp dir. */
export function tmpEmpty() {
  return mkdtempSync(join(tmpdir(), 'product-md-test-'));
}

/**
 * Write files into dir.
 * @param {string} dir
 * @param {Record<string,string>} files
 */
export function put(dir, files) {
  for (const [p, c] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), c);
  }
}

/** Capture CLI I/O. @param {string} cwd */
export function io(cwd) {
  /** @type {string[]} */ const out = [];
  /** @type {string[]} */ const err = [];
  return { out, err, opts: { cwd, color: false, env: { PRODUCT_MD_TODAY: TODAY }, out: (/** @type {string} */ s) => out.push(s), err: (/** @type {string} */ s) => err.push(s) } };
}
