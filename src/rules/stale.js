import { isIsoDate, daysBetween } from '../util.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD010',
  name: 'stale',
  severity: 'warning',
  title: 'Not reviewed recently',
  description: 'Each file was reviewed within staleDays (default 120) and its updated date is not in the future. Agents trust stale context as much as fresh context.',
  check(ctx, o) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    for (const d of [ctx.product, ...ctx.personas, ctx.strategy, ctx.metrics]) {
      if (!d.exists || d.error) continue;
      const u = d.data.updated;
      if (!isIsoDate(u)) continue;
      const age = daysBetween(u, o.today);
      if (age > o.staleDays) out.push({ file: d.file, line: d.keyLines.updated ?? 1, message: `Last updated ${age} days ago (${u}).`, fix: 'Review it, then bump updated.' });
      if (age < 0) out.push({ file: d.file, line: d.keyLines.updated ?? 1, message: `updated ${u} is in the future.`, fix: 'Use the date you last reviewed it.' });
    }
    return out;
  },
};
