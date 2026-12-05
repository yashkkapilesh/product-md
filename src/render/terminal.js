// Terminal output: the catalogue as aligned columns. 80 columns, restrained colour, NO_COLOR aware.
import { pl } from '../util.js';

/** @typedef {import('../report.js').Report} Report */

export const COLS = 80;

/**
 * @param {boolean} on
 */
export function palette(on) {
  /** @param {string} code */
  const c = (code) => (/** @type {string} */ s) => (on && s ? `\x1b[${code}m${s}\x1b[0m` : s);
  return { bold: c('1'), dim: c('2'), red: c('31'), yellow: c('33'), green: c('32'), sig: c('1;38;5;67') };
}

/**
 * Word-wrap to width; long words are hard-split.
 * @param {string} s
 * @param {number} width
 */
export function wrapCols(s, width) {
  const words = String(s).replace(/\s+/g, ' ').trim().split(' ');
  /** @type {string[]} */ const lines = [];
  let cur = '';
  for (let w of words) {
    while (w.length > width) {
      if (cur) lines.push(cur);
      cur = '';
      lines.push(w.slice(0, width));
      w = w.slice(width);
    }
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= width) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

/**
 * @param {string} s
 * @param {number} n
 */
export function clip(s, n) {
  const t = String(s);
  return t.length <= n ? t : t.slice(0, Math.max(0, n - 1)).replace(/\s+$/, '') + '…';
}

/**
 * @param {string} s
 * @param {number} n
 */
const pad = (s, n) => clip(s, n).padEnd(n);

/**
 * Filled slots as "7/8" (partial slots count as filled only when complete).
 * @param {import('../score.js').Card} c
 */
export function tally(c) {
  return `${c.slots.filter((s) => s.fill >= 1).length}/${c.slots.length}`;
}

/**
 * @param {Report} rep
 * @param {{color?: boolean, verbose?: boolean, maxFindings?: number}} [o]
 */
export function toTerminal(rep, o = {}) {
  const p = palette(!!o.color);
  const s = rep.score;
  const v = rep.validation;
  const out = [];
  out.push(`${p.bold('product-md')}  ${rep.project}  ${p.dim(`${rep.folder}/`)}`);
  out.push('');
  out.push(p.bold(rep.finding));
  for (const l of wrapCols(rep.sentence, COLS)) out.push(l);
  out.push('');
  const filled = Math.round(s.score / 5);
  out.push(`  Readiness  ${p.sig(String(s.score))}/100  ${'#'.repeat(filled)}${p.dim('.'.repeat(20 - filled))}  ${s.ready ? p.green('product.md-ready') : `ready at 80${v.errors ? ` with 0 errors (${v.errors} now)` : ''}`}`);
  out.push('');
  out.push(p.dim(`  ${pad('Card', 24)}${pad('File', 26)}${'Filled'.padStart(7)}  Blank`));
  for (const c of s.cards) {
    const file = c.file.split('/').slice(1).join('/') || c.file;
    if (!c.filed) {
      out.push(`  ${pad(c.title, 24)}${pad(file, 26)}${p.yellow('missing'.padStart(7))}  not filed`);
      continue;
    }
    const blanks = c.slots.filter((x) => x.fill < 1).map((x) => x.label);
    out.push(`  ${pad(c.title, 24)}${pad(file, 26)}${tally(c).padStart(7)}  ${clip(blanks.join(', ') || '-', COLS - 61)}`);
  }
  out.push('');
  const shown = o.verbose ? v.findings : v.findings.slice(0, o.maxFindings ?? 8);
  out.push(`${p.bold('Findings')}  ${v.errors} ${pl(v.errors, 'error')}, ${v.warnings} ${pl(v.warnings, 'warning')}`);
  if (!v.findings.length) out.push('  Every file passes all checks.');
  for (const f of shown) {
    const ref = `${clip(`${f.file.split('/').pop()}:${f.line}`, 23)} `.padEnd(24);
    const sev = f.severity === 'error' ? p.red(f.rule) : p.yellow(f.rule);
    const lines = wrapCols(f.message, COLS - 34);
    out.push(`  ${ref}${sev}  ${lines[0]}`);
    for (const l of lines.slice(1)) out.push(`${' '.repeat(34)}${l}`);
  }
  if (shown.length < v.findings.length) out.push(p.dim(`  …and ${v.findings.length - shown.length} more. Run product-md validate for all of them.`));
  for (const sk of rep.skipped) out.push(p.yellow(`  skipped ${sk}`));
  return out.join('\n') + '\n';
}

/**
 * validate command: findings with fixes, one block each.
 * @param {Report} rep
 * @param {{color?: boolean}} [o]
 */
export function validateTerminal(rep, o = {}) {
  const p = palette(!!o.color);
  const v = rep.validation;
  const out = [`${p.bold(`${rep.score.score}/100`)}  ${rep.finding}`, ''];
  for (const f of v.findings) {
    out.push(`${f.file}:${f.line}  ${f.severity === 'error' ? p.red(`error ${f.rule}`) : p.yellow(`warning ${f.rule}`)} ${f.name}`);
    for (const l of wrapCols(f.message, COLS - 4)) out.push(`    ${l}`);
    for (const l of wrapCols(`Fix: ${f.fix}`, COLS - 4)) out.push(p.dim(`    ${l}`));
  }
  if (!v.findings.length) out.push('Every file passes all checks.');
  out.push('');
  out.push(`${v.errors} ${pl(v.errors, 'error')}, ${v.warnings} ${pl(v.warnings, 'warning')}. ${rep.score.ready ? 'product.md-ready.' : 'Not ready yet: ready means 80 or more and no errors.'}`);
  return out.join('\n') + '\n';
}
