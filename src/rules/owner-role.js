import { looksLikePerson } from '../fields.js';
import { metricObjects, lineOf } from './helpers.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD013',
  name: 'owner-role',
  severity: 'warning',
  title: 'Owner is a person, not a role',
  description: 'Owner fields name a role (Group PM, Growth PM, Head of Product), not a person or an email address, so the context survives team changes and is safe to share with tools.',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    for (const d of [ctx.product, ctx.strategy, ...ctx.decisions]) {
      if (d.exists && looksLikePerson(d.data.owner)) out.push({ file: d.file, line: d.keyLines.owner ?? 1, message: `owner "${d.data.owner}" looks like a person.`, fix: 'Use the role instead, e.g. "Group PM".' });
    }
    for (const { m, path, label } of metricObjects(ctx)) {
      if (looksLikePerson(m.owner)) out.push({ file: ctx.metrics.file, line: lineOf(ctx.metrics, `${path}.owner`), message: `${label}: owner "${m.owner}" looks like a person.`, fix: 'Use the role instead, e.g. "Growth PM".' });
    }
    return out;
  },
};
