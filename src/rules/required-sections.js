import { findSection } from '../load.js';
import { mdDocs } from './helpers.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD005',
  name: 'required-sections',
  severity: 'error',
  title: 'Required section missing',
  description: 'Every required "## " section is present and has text under it (product: Problem, Solution, Users; persona: Goals, Pains; strategy: Vision, Bets; decision: Context, Decision).',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    for (const { doc, spec } of mdDocs(ctx)) {
      for (const s of spec.sections.filter((x) => x.level === 'required')) {
        const found = findSection(doc, s);
        if (!found) out.push({ file: doc.file, line: 1, message: `No "## ${s.heading}" section.`, fix: `Add "## ${s.heading}": ${s.description}` });
        else if (!found.text) out.push({ file: doc.file, line: found.line, message: `"## ${found.heading}" is empty.`, fix: s.description });
      }
    }
    return out;
  },
};
