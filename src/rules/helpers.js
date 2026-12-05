// Helpers shared by rules.
import { PRODUCT, PERSONA, STRATEGY, DECISION, METRIC_FIELDS } from '../spec.js';

/**
 * @typedef {import('../load.js').Doc} Doc
 * @typedef {import('../load.js').Context} Context
 * @typedef {{file: string, line: number, message: string, fix: string}} RawFinding
 * @typedef {object} Rule
 * @property {string} id
 * @property {string} name
 * @property {'error'|'warning'} severity
 * @property {string} title
 * @property {string} description
 * @property {(ctx: Context, o: {today: string, staleDays: number}) => RawFinding[]} check
 */

/**
 * Markdown docs that exist and parsed, each with its spec.
 * @param {Context} ctx
 * @returns {{doc: Doc, spec: import('../spec.js').KindSpec}[]}
 */
export function mdDocs(ctx) {
  /** @type {{doc: Doc, spec: import('../spec.js').KindSpec}[]} */ const out = [];
  if (ctx.product.exists) out.push({ doc: ctx.product, spec: PRODUCT });
  for (const p of ctx.personas) out.push({ doc: p, spec: PERSONA });
  if (ctx.strategy.exists) out.push({ doc: ctx.strategy, spec: STRATEGY });
  for (const d of ctx.decisions) out.push({ doc: d, spec: DECISION });
  return out.filter((x) => !x.doc.error);
}

/**
 * Metric objects in metrics.yaml with a label and key path.
 * @param {Context} ctx
 * @returns {{m: Record<string, any>, path: string, label: string}[]}
 */
export function metricObjects(ctx) {
  const d = ctx.metrics;
  if (!d.exists || d.error) return [];
  /** @type {{m: Record<string, any>, path: string, label: string}[]} */ const out = [];
  const ns = d.data.north_star;
  if (ns && typeof ns === 'object' && !Array.isArray(ns)) out.push({ m: ns, path: 'north_star', label: 'north_star' });
  const list = Array.isArray(d.data.metrics) ? d.data.metrics : [];
  list.forEach((m, i) => {
    if (m && typeof m === 'object' && !Array.isArray(m)) out.push({ m, path: `metrics[${i}]`, label: `metric ${typeof m.id === 'string' ? m.id : i + 1}` });
  });
  return out;
}

/**
 * Line of a key in a doc (front matter or YAML path), falling back to 1.
 * @param {Doc} doc
 * @param {string} key
 */
export function lineOf(doc, key) {
  return doc.keyLines[key] ?? doc.keyLines[`${key}.id`] ?? 1;
}

export { METRIC_FIELDS };
