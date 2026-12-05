import { PLACEHOLDER } from '../fields.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD011',
  name: 'placeholder',
  severity: 'warning',
  title: 'Template text left in',
  description: 'No TODO, TBD, ??? or <fill in ...> text from the init templates is left in any file.',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    for (const d of [ctx.product, ...ctx.personas, ctx.strategy, ctx.metrics, ...ctx.decisions]) {
      if (!d.exists) continue;
      const lines = d.text.split('\n');
      const hits = lines.map((l, i) => (PLACEHOLDER.test(l) ? i + 1 : 0)).filter(Boolean);
      if (hits.length) out.push({ file: d.file, line: hits[0], message: `${hits.length} ${hits.length === 1 ? 'line still holds' : 'lines still hold'} template text (first on line ${hits[0]}).`, fix: 'Replace it with real content, or delete the line.' });
    }
    return out;
  },
};
