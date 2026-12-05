import { fieldProblem } from '../fields.js';
import { findSection } from '../load.js';
import { mdDocs, metricObjects, lineOf, METRIC_FIELDS } from './helpers.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD006',
  name: 'recommended',
  severity: 'warning',
  title: 'Recommended field or section blank',
  description: 'Recommended fields and sections are filled in: they are what makes the context useful to an agent (non-goals, persona quotes, metric targets and sources).',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    for (const { doc, spec } of mdDocs(ctx)) {
      const f = spec.fields.filter((x) => x.level === 'recommended' && fieldProblem(x, doc.data[x.key]) === 'blank').map((x) => x.key);
      const s = spec.sections.filter((x) => x.level === 'recommended' && !findSection(doc, x)?.text).map((x) => `## ${x.heading}`);
      const all = [...f, ...s];
      if (all.length) out.push({ file: doc.file, line: 1, message: `Blank: ${all.join(', ')}.`, fix: `Fill ${all.length === 1 ? 'it' : 'them'} in; see SPEC.md (${spec.title}) for what goes there.` });
    }
    const m = ctx.metrics;
    for (const { m: obj, path, label } of metricObjects(ctx)) {
      const f = METRIC_FIELDS.filter((x) => x.level === 'recommended' && fieldProblem(x, obj[x.key]) === 'blank').map((x) => x.key);
      if (f.length) out.push({ file: m.file, line: lineOf(m, path), message: `${label} has no ${f.join(', ')}.`, fix: f.includes('target') ? 'Add a target for this horizon, so agents can tell good from bad.' : 'Fill in the blank fields.' });
    }
    if (m.exists && !m.error && (!Array.isArray(m.data.metrics) || !m.data.metrics.length)) out.push({ file: m.file, line: 1, message: 'Only a north star, no metrics under it.', fix: 'List the two to six input metrics that move the north star.' });
    return out;
  },
};
