// What agents get: the context bundle, single-file lookups, and logging a decision.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { findSection, personaId, bets, bullets } from './load.js';
import { PRODUCT, PERSONA, STRATEGY } from './spec.js';
import { asNumber } from './fields.js';
import { stringifyFrontMatter } from './frontmatter.js';
import { DECISION_STATUSES } from './spec.js';
import { slugify, isIsoDate, clipText } from './util.js';

/**
 * @param {unknown} v
 */
function n(v) {
  const x = asNumber(v);
  return x === null ? String(v ?? '') : x.toLocaleString('en-US');
}

/**
 * One metric as a line: "Name (id): 41 % now, target 65 %".
 * @param {Record<string, any>} m
 */
export function metricLine(m) {
  const u = m.unit ? (String(m.unit).startsWith('%') ? String(m.unit) : ` ${m.unit}`) : '';
  const now = m.current !== undefined && m.current !== null ? `${n(m.current)}${u} now` : 'no current value';
  const tgt = m.target !== undefined && m.target !== null ? `, target ${n(m.target)}${u}` : ', no target';
  const dir = m.direction === 'down' ? ' (lower is better)' : '';
  return `${m.name ?? m.id} (${m.id ?? 'no id'}): ${now}${tgt}${dir}`;
}

/**
 * @param {import('./load.js').Doc} doc
 * @param {import('./spec.js').SectionSpec} spec
 */
const sec = (doc, spec) => findSection(doc, spec)?.text ?? '';

/**
 * A persona as compact Markdown.
 * @param {import('./load.js').Doc} p
 */
export function personaText(p) {
  const d = p.data;
  const head = [d.role, d.segment, asNumber(d.share) !== null ? `${asNumber(d.share)}% of users` : ''].filter(Boolean).join(', ');
  const goals = bullets(sec(p, PERSONA.sections[0]));
  const pains = bullets(sec(p, PERSONA.sections[1]));
  const quotes = bullets(sec(p, PERSONA.sections[2]));
  return [`### ${d.name ?? personaId(p)} (${personaId(p)})`, head, goals.length ? `Goals: ${goals.join('; ')}` : '', pains.length ? `Pains: ${pains.join('; ')}` : '', quotes.length ? `Quotes: ${quotes.join(' ')}` : ''].filter(Boolean).join('\n');
}

/**
 * Strategy as compact Markdown.
 * @param {import('./load.js').Context} ctx
 */
export function strategyText(ctx) {
  const s = ctx.strategy;
  if (!s.exists) return '';
  const b = bets(s);
  return [
    `## Strategy${s.data.horizon ? ` (${s.data.horizon})` : ''}`,
    sec(s, STRATEGY.sections[0]),
    b.length ? `Bets:\n${b.map((x) => `- ${x.name}${x.text ? `: ${x.text}` : ''}${x.metric ? ` [moves ${x.metric}]` : ''}`).join('\n')}` : '',
    bullets(sec(s, STRATEGY.sections[2])).length ? `Not doing: ${bullets(sec(s, STRATEGY.sections[2])).join('; ')}` : '',
    bullets(sec(s, STRATEGY.sections[3])).length ? `Principles: ${bullets(sec(s, STRATEGY.sections[3])).join('; ')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Metrics as compact Markdown.
 * @param {import('./load.js').Context} ctx
 */
export function metricsText(ctx) {
  const d = ctx.metrics;
  if (!d.exists || d.error) return '';
  const ns = d.data.north_star;
  const list = Array.isArray(d.data.metrics) ? d.data.metrics.filter((m) => m && typeof m === 'object') : [];
  return [`## Metrics${d.data.updated ? ` (as of ${d.data.updated})` : ''}`, ns && typeof ns === 'object' ? `North star: ${metricLine(ns)}.${ns.definition ? ` Counts: ${ns.definition}` : ''}` : '', ...list.map((m) => `- ${metricLine(m)}`)].filter(Boolean).join('\n');
}

/**
 * The context bundle every agent should read first. Deterministic; trimmed to maxChars.
 * @param {import('./load.js').Context} ctx
 * @param {{maxChars?: number, include?: string[]}} [o]
 */
export function contextBundle(ctx, o = {}) {
  const max = o.maxChars ?? 12000;
  const inc = new Set(o.include ?? ['product', 'personas', 'strategy', 'metrics', 'decisions']);
  const p = ctx.product;
  const d = p.data;
  /** @type {string[]} */ const parts = [];
  if (inc.has('product') && p.exists) {
    parts.push([`# ${d.name ?? 'Product'}${d.stage ? ` (${d.stage})` : ''}`, d.one_liner ?? '', `Owner: ${d.owner ?? 'unknown'}. Updated ${d.updated ?? 'unknown'}. Source: ${ctx.rel}/ (product.md spec ${d.spec ?? '0.1'}).`].filter(Boolean).join('\n'));
    for (const s of PRODUCT.sections) {
      const t = sec(p, s);
      if (t) parts.push(`## ${s.heading}\n${t}`);
    }
  }
  if (inc.has('personas') && ctx.personas.length) parts.push(`## Personas\n${ctx.personas.map(personaText).join('\n\n')}`);
  if (inc.has('strategy')) parts.push(strategyText(ctx));
  if (inc.has('metrics')) parts.push(metricsText(ctx));
  if (inc.has('decisions') && ctx.decisions.length) {
    const recent = [...ctx.decisions].sort((a, b) => String(b.data.date ?? '').localeCompare(String(a.data.date ?? ''))).slice(0, 8);
    parts.push(`## Recent decisions\n${recent.map((x) => `- ${String(x.data.id ?? '').padStart(4, '0')} (${x.data.date ?? 'no date'}, ${x.data.status ?? 'no status'}) ${x.data.title ?? x.file}`).join('\n')}`);
  }
  let text = parts.filter(Boolean).join('\n\n');
  let truncated = false;
  if (text.length > max) {
    text = `${text.slice(0, max - 60).replace(/\s+\S*$/, '')}\n\n[trimmed to ${max} characters]`;
    truncated = true;
  }
  return { text: `${text}\n`, chars: text.length, tokens: Math.ceil(text.length / 4), truncated };
}

/**
 * Find a persona by id, or by a word in its name or role.
 * @param {import('./load.js').Context} ctx
 * @param {string} q
 */
export function findPersona(ctx, q) {
  const s = String(q ?? '').toLowerCase().trim();
  if (!s) return null;
  return ctx.personas.find((p) => personaId(p) === s) ?? ctx.personas.find((p) => `${p.data.name ?? ''} ${p.data.role ?? ''} ${p.data.segment ?? ''}`.toLowerCase().includes(s)) ?? null;
}

/**
 * Next free decision number.
 * @param {import('./load.js').Context} ctx
 */
export function nextDecisionNumber(ctx) {
  const nums = ctx.decisions.map((d) => asNumber(d.data.id) ?? Number(/^(\d{4})-/.exec(d.file.split('/').pop() ?? '')?.[1] ?? 0));
  return Math.max(0, ...nums) + 1;
}

/**
 * Write decisions/NNNN-title.md. Text is flattened and quoted so it cannot inject front matter or headings.
 * @param {import('./load.js').Context} ctx
 * @param {{title: string, decision: string, context?: string, consequences?: string, owner?: string, status?: string, date: string, tags?: string[], supersedes?: number[]}} d
 * @param {{dryRun?: boolean}} [o]
 */
export function logDecision(ctx, d, o = {}) {
  const title = clipText(d.title, 200);
  if (!title) throw new Error('title is required');
  if (!String(d.decision ?? '').trim()) throw new Error('decision is required');
  const status = d.status ?? 'accepted';
  if (!DECISION_STATUSES.includes(status)) throw new Error(`status must be one of ${DECISION_STATUSES.join(', ')}`);
  if (!isIsoDate(d.date)) throw new Error('date must be YYYY-MM-DD');
  const num = nextDecisionNumber(ctx);
  const name = `${String(num).padStart(4, '0')}-${slugify(title)}.md`;
  const block = (/** @type {string|undefined} */ t) => String(t ?? '').replace(/\r/g, '').replace(/^(\s*)(#|---)/gm, '$1\\$2').trim().slice(0, 4000);
  const fm = stringifyFrontMatter({ id: num, title, status, date: d.date, owner: clipText(d.owner ?? '', 80) || null, tags: (d.tags ?? []).slice(0, 12).map((t) => clipText(t, 40)), supersedes: (d.supersedes ?? []).map(String) }, ['id', 'title', 'status', 'date', 'owner', 'tags', 'supersedes']);
  const content = `${fm}\n# ${String(num).padStart(4, '0')}. ${title.replace(/^#+/, '')}\n\n## Context\n\n${block(d.context) || 'Logged through product-md; add the context.'}\n\n## Decision\n\n${block(d.decision)}\n${d.consequences ? `\n## Consequences\n\n${block(d.consequences)}\n` : ''}`;
  const dir = join(ctx.dir, 'decisions');
  const path = join(dir, name);
  if (!o.dryRun) {
    if (existsSync(path)) throw new Error(`${name} already exists`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path, content, { flag: 'wx' });
  }
  return { number: num, file: `${ctx.rel}/decisions/${name}`, content, written: !o.dryRun };
}
