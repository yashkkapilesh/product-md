import { asNumber } from '../fields.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD012',
  name: 'decision-numbers',
  severity: 'error',
  title: 'Decision numbering broken',
  description: 'Decision files are named NNNN-title.md, the id matches the prefix, numbers are unique, and supersedes / superseded_by point at decisions that exist.',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    const nums = new Map();
    for (const d of ctx.decisions) {
      const name = d.file.split('/').pop() ?? '';
      const prefix = /^(\d{4})-/.exec(name)?.[1];
      const id = asNumber(d.data.id);
      if (!prefix) out.push({ file: d.file, line: 1, message: `${name} does not start with a four-digit number.`, fix: 'Rename it to NNNN-title.md.' });
      else if (id !== null && id !== Number(prefix)) out.push({ file: d.file, line: d.keyLines.id ?? 1, message: `id ${id} does not match the file prefix ${prefix}.`, fix: `Set id: ${Number(prefix)} or rename the file.` });
      const n = id ?? (prefix ? Number(prefix) : null);
      if (n !== null) {
        if (nums.has(n)) out.push({ file: d.file, line: d.keyLines.id ?? 1, message: `Decision ${n} is also used by ${nums.get(n)}.`, fix: 'Give it the next free number.' });
        else nums.set(n, name);
      }
    }
    for (const d of ctx.decisions) {
      for (const key of ['supersedes', 'superseded_by']) {
        const v = d.data[key];
        const list = Array.isArray(v) ? v : v === null || v === undefined || v === '' ? [] : [v];
        for (const x of list) {
          const n = asNumber(x);
          if (n !== null && !nums.has(n)) out.push({ file: d.file, line: d.keyLines[key] ?? 1, message: `${key} points at decision ${n}, which does not exist.`, fix: 'Fix the number or remove it.' });
        }
      }
    }
    return out;
  },
};
