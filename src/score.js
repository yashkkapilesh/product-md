// Index cards and the readiness score. Each context file is a card; each card has typed slots.
// A slot is filled when its value is present, valid and not template text. Score = weighted completeness.
import { PRODUCT, PERSONA, STRATEGY, METRICS, DECISION, METRIC_FIELDS } from './spec.js';
import { fieldProblem, isPlaceholder, asNumber } from './fields.js';
import { findSection, personaId, bets, bullets } from './load.js';
import { clipText, pl } from './util.js';

/**
 * @typedef {object} Slot
 * @property {string} label
 * @property {string} value     display text ('' when blank)
 * @property {number} fill      0..1 (partial for "4 of 5" style slots)
 * @property {string} [note]    why it is not filled
 * @typedef {object} Card
 * @property {string} kind
 * @property {string} title     typed heading
 * @property {string} call      call number, e.g. "PMD 1"
 * @property {string} file
 * @property {boolean} filed
 * @property {Slot[]} slots
 * @property {number} completeness 0..1
 * @typedef {object} Score
 * @property {number} score     0..100
 * @property {boolean} ready
 * @property {Card[]} cards
 * @property {{kind: string, title: string, weight: number, completeness: number, points: number}[]} parts
 * @property {number} filed
 * @property {number} missing
 * @property {number} blank     slots not filled across filed cards
 * @property {number} slots
 */

export const READY_AT = 80;

/**
 * Position of an id in the product.md personas list (unlisted ones go last).
 * @param {string[]} list
 * @param {string} id
 */
const rank = (list, id) => (list.includes(id) ? list.indexOf(id) : list.length);

/**
 * @param {unknown} v
 */
function show(v) {
  if (Array.isArray(v)) return v.map(String).join(', ');
  if (v === null || v === undefined) return '';
  return String(v);
}

/**
 * @param {import('./spec.js').FieldSpec} f
 * @param {unknown} v
 * @returns {Slot}
 */
function fieldSlot(f, v) {
  const p = fieldProblem(f, v);
  if (p === 'blank') return { label: f.label, value: '', fill: 0, note: 'blank' };
  if (p) return { label: f.label, value: clipText(show(v), 60), fill: 0, note: 'invalid' };
  if (isPlaceholder(v)) return { label: f.label, value: clipText(show(v), 60), fill: 0, note: 'template text' };
  return { label: f.label, value: clipText(show(v), 60), fill: 1 };
}

/**
 * @param {import('./load.js').Doc} doc
 * @param {import('./spec.js').SectionSpec} s
 * @returns {Slot}
 */
function sectionSlot(doc, s) {
  const sec = findSection(doc, s);
  if (!sec || !sec.text) return { label: s.heading, value: '', fill: 0, note: sec ? 'empty' : 'blank' };
  if (isPlaceholder(sec.text)) return { label: s.heading, value: clipText(sec.text, 60), fill: 0, note: 'template text' };
  const items = bullets(sec.text);
  const firstLine = sec.text.split('\n').find((l) => l.trim()) ?? '';
  const value = items.length > 1 ? `${items.length} ${pl(items.length, 'item')}: ${items[0].replace(/\*\*/g, '')}` : firstLine.replace(/^[-*+]\s+/, '').replace(/\*\*/g, '');
  return { label: s.heading, value: clipText(value, 60), fill: 1 };
}

/**
 * @param {Slot[]} slots
 */
const completeness = (slots) => (slots.length ? slots.reduce((a, s) => a + s.fill, 0) / slots.length : 0);

/**
 * @param {import('./spec.js').KindSpec} spec
 */
const slotFields = (spec) => spec.fields.filter((f) => f.level !== 'optional' && !(spec.kind === 'persona' && f.key === 'id'));
/**
 * @param {import('./spec.js').KindSpec} spec
 */
const slotSections = (spec) => spec.sections.filter((s) => s.level !== 'optional');

/**
 * @param {import('./load.js').Doc} doc
 * @param {import('./spec.js').KindSpec} spec
 * @param {string} title
 * @param {string} call
 * @returns {Card}
 */
function mdCard(doc, spec, title, call) {
  if (!doc.exists) return { kind: spec.kind, title, call, file: doc.file, filed: false, slots: [...slotFields(spec).map((f) => ({ label: f.label, value: '', fill: 0, note: 'not filed' })), ...slotSections(spec).map((s) => ({ label: s.heading, value: '', fill: 0, note: 'not filed' }))], completeness: 0 };
  const slots = doc.error ? [{ label: 'File', value: 'cannot be read', fill: 0, note: 'invalid' }] : [...slotFields(spec).map((f) => fieldSlot(f, doc.data[f.key])), ...slotSections(spec).map((s) => sectionSlot(doc, s))];
  return { kind: spec.kind, title, call, file: doc.file, filed: true, slots, completeness: completeness(slots) };
}

/**
 * @param {import('./load.js').Context} ctx
 * @returns {Card}
 */
function metricsCard(ctx) {
  const d = ctx.metrics;
  const labels = ['Updated', 'North star', 'Definition', 'Current', 'Target', 'Metrics', 'Targets', 'Owners', 'Sources'];
  if (!d.exists) return { kind: 'metrics', title: 'Metrics', call: 'PMD 3', file: d.file, filed: false, slots: labels.map((label) => ({ label, value: '', fill: 0, note: 'not filed' })), completeness: 0 };
  if (d.error) return { kind: 'metrics', title: 'Metrics', call: 'PMD 3', file: d.file, filed: true, slots: [{ label: 'File', value: 'cannot be read', fill: 0, note: 'invalid' }], completeness: 0 };
  const ns = d.data.north_star && typeof d.data.north_star === 'object' && !Array.isArray(d.data.north_star) ? d.data.north_star : {};
  const list = (Array.isArray(d.data.metrics) ? d.data.metrics : []).filter((m) => m && typeof m === 'object' && !Array.isArray(m));
  const F = Object.fromEntries(METRIC_FIELDS.map((f) => [f.key, f]));
  const share = (/** @type {string} */ key, /** @type {string} */ label) => {
    if (!list.length) return { label, value: '', fill: 0, note: 'no metrics' };
    const ok = list.filter((m) => fieldProblem(F[key], m[key]) === null && !isPlaceholder(m[key])).length;
    return { label, value: `${ok} of ${list.length}`, fill: ok / list.length, ...(ok < list.length ? { note: `${list.length - ok} blank` } : {}) };
  };
  const unit = typeof ns.unit === 'string' ? ` ${ns.unit}` : '';
  const num = (/** @type {unknown} */ v) => {
    const n = asNumber(v);
    return n === null ? v : n.toLocaleString('en-US');
  };
  /** @type {Slot[]} */ const slots = [
    fieldSlot(METRICS.fields[0], d.data.updated),
    { ...fieldSlot(F.name, ns.name), label: 'North star' },
    fieldSlot(F.definition, ns.definition),
    (() => {
      const s = fieldSlot(F.current, ns.current);
      return s.fill ? { ...s, value: `${num(ns.current)}${unit}` } : s;
    })(),
    (() => {
      const s = fieldSlot(F.target, ns.target);
      return s.fill ? { ...s, value: `${num(ns.target)}${unit}` } : s;
    })(),
    list.length ? { label: 'Metrics', value: `${list.length} under the north star`, fill: 1 } : { label: 'Metrics', value: '', fill: 0, note: 'none' },
    share('target', 'Targets'),
    share('owner', 'Owners'),
    share('source', 'Sources'),
  ];
  return { kind: 'metrics', title: 'Metrics', call: 'PMD 3', file: d.file, filed: true, slots, completeness: completeness(slots) };
}

/**
 * @param {import('./load.js').Context} ctx
 * @returns {Card}
 */
function strategyCard(ctx) {
  const c = mdCard(ctx.strategy, STRATEGY, 'Strategy', 'PMD 4');
  if (!c.filed || ctx.strategy.error) return c;
  const b = bets(ctx.strategy);
  const slot = c.slots.find((s) => s.label === 'Bets');
  if (slot && slot.fill && b.length) {
    const tied = b.filter((x) => x.metric).length;
    slot.value = `${b.length} ${pl(b.length, 'bet')}, ${tied} tied to a metric`;
  }
  return c;
}

/**
 * @param {import('./load.js').Context} ctx
 * @returns {Card}
 */
function decisionsCard(ctx) {
  const labels = ['Records', 'Latest', 'In force', 'Complete'];
  if (!ctx.decisions.length) return { kind: 'decisions', title: 'Decisions', call: 'PMD 5', file: `${ctx.rel}/decisions/`, filed: false, slots: labels.map((label) => ({ label, value: '', fill: 0, note: 'not filed' })), completeness: 0 };
  const each = ctx.decisions.map((d) => mdCard(d, DECISION, '', ''));
  const avg = each.reduce((a, c) => a + c.completeness, 0) / each.length;
  const full = each.filter((c) => c.completeness === 1).length;
  const last = [...ctx.decisions].sort((a, b) => String(a.data.date ?? '').localeCompare(String(b.data.date ?? ''))).pop();
  const inForce = ctx.decisions.filter((d) => String(d.data.status).toLowerCase() === 'accepted').length;
  /** @type {Slot[]} */ const slots = [
    { label: 'Records', value: `${ctx.decisions.length} filed`, fill: 1 },
    { label: 'Latest', value: clipText(`${last?.data.date ?? ''} ${last?.data.title ?? last?.file.split('/').pop()}`, 60), fill: 1 },
    { label: 'In force', value: `${inForce} accepted`, fill: 1 },
    { label: 'Complete', value: `${full} of ${each.length}`, fill: avg, ...(full < each.length ? { note: `${each.length - full} incomplete` } : {}) },
  ];
  return { kind: 'decisions', title: 'Decisions', call: 'PMD 5', file: `${ctx.rel}/decisions/`, filed: true, slots, completeness: avg };
}

/**
 * Build the index cards and the score.
 * @param {import('./load.js').Context} ctx
 * @param {import('./validate.js').Validation} v
 * @returns {Score}
 */
export function score(ctx, v) {
  const product = mdCard(ctx.product, PRODUCT, ctx.product.data.name ? String(ctx.product.data.name) : 'Product', 'PMD 1');
  const listed = Array.isArray(ctx.product.data.personas) ? ctx.product.data.personas.map(String) : [];
  const filedIds = ctx.personas.map(personaId);
  const personaCards = [
    ...[...ctx.personas]
      .sort((a, b) => rank(listed, personaId(a)) - rank(listed, personaId(b)))
      .map((p) => mdCard(p, PERSONA, p.data.name ? String(p.data.name) : personaId(p), 'PMD 2')),
    ...listed.filter((id) => !filedIds.includes(id)).map((id) => mdCard({ kind: 'persona', file: `${ctx.rel}/personas/${id}.md`, exists: false, data: {}, keyLines: {}, body: '', title: '', sections: [], text: '', error: null, errorLine: 0 }, PERSONA, id, 'PMD 2')),
  ];
  if (!personaCards.length) personaCards.push(mdCard({ kind: 'persona', file: `${ctx.rel}/personas/`, exists: false, data: {}, keyLines: {}, body: '', title: '', sections: [], text: '', error: null, errorLine: 0 }, PERSONA, 'Personas', 'PMD 2'));
  const metrics = metricsCard(ctx);
  const strategy = strategyCard(ctx);
  const decisions = decisionsCard(ctx);
  const cards = [product, strategy, metrics, ...personaCards, decisions];
  const avg = (/** @type {Card[]} */ cs) => cs.reduce((a, c) => a + c.completeness, 0) / cs.length;
  const parts = [
    { kind: 'product', title: 'product.md', weight: PRODUCT.weight, completeness: product.completeness },
    { kind: 'persona', title: 'personas/', weight: PERSONA.weight, completeness: avg(personaCards) },
    { kind: 'metrics', title: 'metrics.yaml', weight: METRICS.weight, completeness: metrics.completeness },
    { kind: 'strategy', title: 'strategy.md', weight: STRATEGY.weight, completeness: strategy.completeness },
    { kind: 'decision', title: 'decisions/', weight: DECISION.weight, completeness: decisions.completeness },
  ].map((p) => ({ ...p, points: Math.round(p.weight * p.completeness * 10) / 10 }));
  const total = Math.round(parts.reduce((a, p) => a + p.weight * p.completeness, 0));
  const filedCards = cards.filter((c) => c.filed);
  return {
    score: total,
    ready: total >= READY_AT && v.errors === 0,
    cards,
    parts,
    filed: filedCards.length,
    missing: cards.length - filedCards.length,
    blank: filedCards.reduce((a, c) => a + c.slots.filter((s) => s.fill < 1).length, 0),
    slots: filedCards.reduce((a, c) => a + c.slots.length, 0),
  };
}
