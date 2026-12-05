import { bets } from '../load.js';
import { metricObjects } from './helpers.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD009',
  name: 'bet-metrics',
  severity: 'warning',
  title: 'Bet not tied to a metric',
  description: 'Each strategy bet names the metric it should move, "(metric: id)", and that id exists in metrics.yaml.',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    const s = ctx.strategy;
    if (!s.exists || s.error) return out;
    const ids = new Set(metricObjects(ctx).map((x) => x.m.id).filter((x) => typeof x === 'string'));
    const line = s.sections.find((x) => /bets|priorities/i.test(x.heading))?.line ?? 1;
    for (const b of bets(s)) {
      if (!b.metric) out.push({ file: s.file, line, message: `Bet "${b.name}" names no metric.`, fix: 'End the bullet with "(metric: <id>)" using an id from metrics.yaml.' });
      else if (ctx.metrics.exists && !ids.has(b.metric)) out.push({ file: s.file, line, message: `Bet "${b.name}" points at metric "${b.metric}", which is not in metrics.yaml.`, fix: `Add "${b.metric}" to metrics.yaml or fix the id.` });
    }
    return out;
  },
};
