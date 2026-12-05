// Everything the renderers need, computed once.
import { loadContext } from './load.js';
import { validate } from './validate.js';
import { score as scoreFn, READY_AT } from './score.js';
import { contextBundle } from './context.js';
import { pl, today as todayFn } from './util.js';
import { VERSION } from './version.js';

/**
 * @typedef {object} Report
 * @property {string} tool
 * @property {string} version
 * @property {string} project
 * @property {string} folder
 * @property {string} date
 * @property {string} finding
 * @property {string} sentence
 * @property {{value: string, label: string}[]} figures
 * @property {import('./score.js').Score} score
 * @property {import('./validate.js').Validation} validation
 * @property {{text: string, chars: number, tokens: number, truncated: boolean}} bundle
 * @property {string[]} skipped
 */

/**
 * @param {import('./load.js').Context} ctx
 * @param {{today?: string, staleDays?: number, rules?: Record<string,string>, project?: string}} [o]
 * @returns {Report}
 */
export function buildReport(ctx, o = {}) {
  const date = o.today ?? todayFn();
  const v = validate(ctx, { today: date, staleDays: o.staleDays, rules: o.rules });
  const s = scoreFn(ctx, v);
  const project = o.project ?? (typeof ctx.product.data.name === 'string' && ctx.product.data.name ? ctx.product.data.name : 'This product');
  const total = s.cards.length;
  let finding;
  if (!ctx.found) finding = 'No product context filed yet';
  else if (s.ready) finding = `${project} is product.md-ready`;
  else if (s.score >= READY_AT) finding = `${v.errors === 1 ? 'One error' : `${v.errors} errors`} from product.md-ready`;
  else if (s.missing) finding = `${s.missing} of ${total} catalogue cards not filed`;
  else finding = `${s.blank} ${pl(s.blank, 'field')} still blank`;
  const missingNames = s.cards.filter((c) => !c.filed).map((c) => c.file.split('/').filter(Boolean).pop());
  const sentence = !ctx.found
    ? `There is no ${ctx.rel}/ folder. Run product-md init to scaffold product.md, personas, metrics, strategy and decisions.`
    : `${s.filed} of ${total} cards filed in ${ctx.rel}/, ${s.blank} of ${s.slots} fields blank${missingNames.length ? `, ${missingNames.join(', ')} missing` : ''}. ${s.ready ? 'Agents and sibling tools can rely on it.' : `Ready means ${READY_AT} or more and no errors.`}`;
  const figures = [
    { value: String(s.score), label: 'Readiness, of 100' },
    { value: `${s.filed}/${total}`, label: 'Cards filed' },
    { value: String(s.blank), label: 'Blank' },
    { value: String(v.errors), label: pl(v.errors, 'Error') },
    { value: String(v.warnings), label: pl(v.warnings, 'Warning') },
  ];
  return { tool: 'product-md', version: VERSION, project, folder: ctx.rel, date, finding, sentence, figures, score: s, validation: v, bundle: contextBundle(ctx), skipped: ctx.skipped };
}

/**
 * Convenience: load and report in one go.
 * @param {string} root
 * @param {string} [dir]
 * @param {Parameters<typeof buildReport>[1]} [o]
 */
export function reportFor(root, dir = 'product', o = {}) {
  return buildReport(loadContext(root, dir), o);
}
