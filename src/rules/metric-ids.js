import { metricObjects, lineOf } from './helpers.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD008',
  name: 'metric-ids',
  severity: 'error',
  title: 'Metric id problem',
  description: 'Metric ids are unique kebab-case strings, so strategy bets and other tools can refer to them.',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    const seen = new Set();
    for (const { m, path, label } of metricObjects(ctx)) {
      const id = m.id;
      if (typeof id !== 'string' || !id) continue;
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) out.push({ file: ctx.metrics.file, line: lineOf(ctx.metrics, `${path}.id`), message: `${label}: id "${id}" is not kebab-case.`, fix: `Use lower-case words joined by hyphens, e.g. ${id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.` });
      if (seen.has(id)) out.push({ file: ctx.metrics.file, line: lineOf(ctx.metrics, `${path}.id`), message: `Metric id "${id}" is used twice.`, fix: 'Give each metric a unique id.' });
      seen.add(id);
    }
    return out;
  },
};
