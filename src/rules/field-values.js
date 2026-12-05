import { fieldProblem } from '../fields.js';
import { mdDocs, metricObjects, lineOf, METRIC_FIELDS } from './helpers.js';
import { METRICS } from '../spec.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD004',
  name: 'field-values',
  severity: 'error',
  title: 'Field value is wrong',
  description: 'Dates are YYYY-MM-DD, enums use the listed values, numbers are numbers, lists are lists, and text stays within its length limit.',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    for (const { doc, spec } of mdDocs(ctx)) {
      for (const f of spec.fields) {
        const p = fieldProblem(f, doc.data[f.key]);
        if (p && p !== 'blank') out.push({ file: doc.file, line: lineOf(doc, f.key), message: `${p[0].toUpperCase()}${p.slice(1)}.`, fix: f.values ? `Use one of: ${f.values.join(', ')}.` : `${f.description} Example: ${f.example}` });
      }
    }
    const m = ctx.metrics;
    if (m.exists && !m.error) {
      const up = fieldProblem(METRICS.fields[0], m.data.updated);
      if (up && up !== 'blank') out.push({ file: m.file, line: lineOf(m, 'updated'), message: `${up[0].toUpperCase()}${up.slice(1)}.`, fix: 'Use YYYY-MM-DD.' });
      if (m.data.metrics !== undefined && m.data.metrics !== null && !Array.isArray(m.data.metrics)) out.push({ file: m.file, line: lineOf(m, 'metrics'), message: 'metrics should be a list of "- id: ..." entries.', fix: 'Indent each metric as a "- " list item.' });
      if (m.data.north_star !== undefined && m.data.north_star !== null && (typeof m.data.north_star !== 'object' || Array.isArray(m.data.north_star))) out.push({ file: m.file, line: lineOf(m, 'north_star'), message: 'north_star should be one metric block with id, name and definition.', fix: 'Indent id:, name:, definition: under north_star:.' });
      for (const { m: obj, path, label } of metricObjects(ctx)) {
        for (const f of METRIC_FIELDS) {
          const p = fieldProblem(f, obj[f.key]);
          if (p && p !== 'blank') out.push({ file: m.file, line: lineOf(m, `${path}.${f.key}`), message: `${label}: ${p}.`, fix: f.values ? `Use one of: ${f.values.join(', ')}.` : `${f.description}` });
        }
      }
    }
    return out;
  },
};
