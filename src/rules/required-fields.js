import { fieldProblem } from '../fields.js';
import { mdDocs, metricObjects, lineOf, METRIC_FIELDS } from './helpers.js';
import { METRICS } from '../spec.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD003',
  name: 'required-fields',
  severity: 'error',
  title: 'Required field missing',
  description: 'Every required front matter field (and every required metric field) is present and not empty.',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    for (const { doc, spec } of mdDocs(ctx)) {
      const miss = spec.fields.filter((f) => f.level === 'required' && fieldProblem(f, doc.data[f.key]) === 'blank').map((f) => f.key);
      if (miss.length) out.push({ file: doc.file, line: 1, message: `Missing ${miss.join(', ')}.`, fix: `Add ${miss.map((k) => `"${k}:"`).join(', ')} to the front matter (see SPEC.md, ${spec.title}).` });
    }
    const m = ctx.metrics;
    if (m.exists && !m.error) {
      const miss = METRICS.fields.filter((f) => f.level === 'required' && (m.data[f.key] === undefined || m.data[f.key] === null)).map((f) => f.key);
      if (miss.length) out.push({ file: m.file, line: 1, message: `metrics.yaml has no ${miss.join(' or ')}.`, fix: `Add ${miss.map((k) => `"${k}:"`).join(' and ')} at the top level.` });
      for (const { m: obj, path, label } of metricObjects(ctx)) {
        const missF = METRIC_FIELDS.filter((f) => f.level === 'required' && fieldProblem(f, obj[f.key]) === 'blank').map((f) => f.key);
        if (missF.length) out.push({ file: m.file, line: lineOf(m, path), message: `${label} has no ${missF.join(', ')}.`, fix: `Give ${label} an ${missF.join(', ')}.` });
      }
    }
    return out;
  },
};
