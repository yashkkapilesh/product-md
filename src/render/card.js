// 1200x630 SVG share card: the finding and score beside a catalogue drawer of index cards.
// Fonts embedded; every string escaped and fitted.
import { esc } from '../util.js';
import { fontFaces, SANS, MONO } from './fonts.js';
import { fit, truncate, truncateMono, wrap, textWidth } from './text.js';
import { LIGHT as T } from './theme.js';
import { tally } from './terminal.js';

/** @typedef {import('../report.js').Report} Report */
/** @typedef {import('../score.js').Card} Card */

export const CARD = { width: 1200, height: 630, margin: 64 };
const DR = { x: 648, w: 488, top: 64, bottom: 566, front: 70 };

/**
 * @param {number} x
 * @param {number} y
 * @param {string} s
 * @param {{size?: number, weight?: number, fill?: string, anchor?: string, mono?: boolean, extra?: string}} [o]
 */
function text(x, y, s, o = {}) {
  return `<text x="${x}" y="${y}" font-size="${o.size ?? 16}"${o.weight && o.weight !== 400 ? ` font-weight="${o.weight}"` : ''} fill="${o.fill ?? T.ink}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.mono ? ' class="m"' : ''}${o.extra ?? ''}>${esc(s)}</text>`;
}

/**
 * Left column layout, exposed for tests.
 * @param {Report} rep
 */
export function cardText(rep) {
  const colW = 520;
  const meta = truncate(`product.md for ${rep.project}`, colW, 22, 400);
  const head = fit(rep.finding, { maxWidth: colW, max: 60, min: 42, weight: 800, maxLines: 2 });
  const s = rep.score;
  const sub = `${s.filed} of ${s.cards.length} cards filed, ${s.blank} fields blank, ${rep.validation.errors} ${rep.validation.errors === 1 ? 'error' : 'errors'}.`;
  const subLines = wrap(sub, colW, 22, 400, 2).lines;
  return { colW, meta, head, subLines };
}

/**
 * Order cards for the drawer: back to front, the product card at the front.
 * At most `max` cards; the rest are summarised.
 * @param {Card[]} cards
 * @param {number} max
 */
export function drawerOrder(cards, max = 8) {
  const front = cards.find((c) => c.kind === 'product') ?? cards[0];
  const rest = cards.filter((c) => c !== front);
  const keep = rest.slice(0, max - 1);
  return { cards: [...keep, front].filter(Boolean), hidden: rest.length - keep.length };
}

/**
 * Slots for the front card when only `room` rows fit: keep blanks visible (up to half the rows),
 * fill the rest with filled slots, in their original order.
 * @param {import('../score.js').Slot[]} slots
 * @param {number} room
 */
export function frontSlots(slots, room) {
  if (slots.length <= room) return slots;
  const blanks = slots.filter((s) => s.fill < 1).slice(0, Math.floor(room / 2));
  const filled = slots.filter((s) => s.fill >= 1).slice(0, room - blanks.length);
  const keep = new Set([...blanks, ...filled]);
  return slots.filter((s) => keep.has(s));
}

/**
 * 1200x630 SVG share card.
 * @param {Report} rep
 */
export function toSvg(rep) {
  const { width: W, height: H, margin: M } = CARD;
  const t = cardText(rep);
  const out = [];
  out.push(text(M, M + 22, t.meta, { size: 22, fill: T.onField2 }));
  const lh = Math.round(t.head.size * 1.04);
  let y = M + 48 + Math.round(t.head.size * 0.86);
  for (const line of t.head.lines) {
    out.push(`<text x="${M}" y="${y}" font-size="${t.head.size}" font-weight="800" letter-spacing="${(-0.02 * t.head.size).toFixed(2)}" fill="#fff">${esc(line)}</text>`);
    y += lh;
  }
  y += 10 - lh + 38;
  for (const l of t.subLines) {
    out.push(text(M, y, l, { size: 22, fill: T.onField2 }));
    y += 30;
  }
  // hero score
  const score = String(rep.score.score);
  const base = 500;
  out.push(`<text x="${M - 6}" y="${base}" font-size="150" font-weight="900" letter-spacing="-6" fill="#fff">${esc(score)}</text>`);
  const sw = textWidth(score, 150, 900) - 6 * score.length;
  out.push(text(M + sw + 6, base, '/100', { size: 40, weight: 700, fill: T.onField2 }));
  out.push(text(M + sw + 6, base - 52, rep.score.ready ? 'ready' : 'readiness', { size: 22, weight: 700, fill: rep.score.ready ? '#fff' : T.onField2 }));

  // footer lockup
  out.push(`<text x="${M}" y="${H - 40}" font-size="20" fill="${T.onField2}"><tspan font-weight="700" fill="#fff">product-md</tspan><tspan dx="14">Part of the PM tools family</tspan><tspan dx="14">github.com/yashkkapilesh/product-md</tspan></text>`);

  out.push(drawerSvg(rep));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${rep.finding}. Readiness ${rep.score.score} of 100.`)}">
<title>${esc(rep.finding)}</title>
<style>${fontFaces({ mono: true })}text{font-family:${SANS}}.m{font-family:${MONO}}</style>
<rect width="${W}" height="${H}" fill="${T.field}"/>
${out.join('\n')}
</svg>
`;
}

/**
 * The drawer of index cards, drawn on the right.
 * @param {Report} rep
 */
export function drawerSvg(rep) {
  const { cards, hidden } = drawerOrder(rep.score.cards, 8);
  const x = DR.x;
  const w = DR.w;
  const frontTop = DR.bottom - DR.front;
  const strip = 38;
  const n = cards.length;
  const top0 = DR.top + 18;
  const out = [];
  // drawer interior
  out.push(`<rect x="${x - 20}" y="${DR.top}" width="${w + 40}" height="${DR.bottom - DR.top}" rx="6" fill="${T.fieldDeep}"/>`);
  cards.forEach((c, i) => {
    const cy = top0 + i * strip;
    const cx = x;
    const isFront = i === n - 1;
    const file = c.file.split('/').slice(1).join('/') || c.file;
    const base = c.file.split('/').filter(Boolean).pop() ?? file;
    if (!c.filed) {
      out.push(`<rect x="${cx + 0.5}" y="${cy + 0.5}" width="${w - 1}" height="${frontTop - cy + 10}" rx="4" fill="${T.fieldDeep}" stroke="#fff" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="8 6"/>`);
      out.push(text(cx + 16, cy + 26, truncateMono(file, 300, 15), { size: 15, mono: true, fill: '#fff' }));
      out.push(text(cx + w - 16, cy + 26, 'not filed', { size: 16, weight: 700, fill: '#fff', anchor: 'end' }));
      return;
    }
    const h = frontTop - cy + 10;
    out.push(`<rect x="${cx}" y="${cy}" width="${w}" height="${h}" rx="4" fill="${T.card}" stroke="${T.cardEdge}"/>`);
    if (!isFront) {
      out.push(text(cx + 16, cy + 26, truncate(c.title, 250, 17, 700), { size: 17, weight: 700, fill: T.type }));
      out.push(text(cx + 290, cy + 26, truncateMono(c.kind === 'decisions' ? 'decisions/' : base, 120, 13), { size: 13, mono: true, fill: T.type2 }));
      const full = c.slots.every((s) => s.fill >= 1);
      out.push(text(cx + w - 16, cy + 26, tally(c).replace('/', ' of '), { size: 15, weight: full ? 700 : 400, fill: full ? T.ok : T.pencil, anchor: 'end' }));
      return;
    }
    // front card: typed fields on ruled lines
    out.push(text(cx + 18, cy + 30, truncate(c.title, 280, 24, 800), { size: 24, weight: 800, fill: T.type }));
    out.push(text(cx + w - 18, cy + 30, tally(c).replace('/', ' of '), { size: 15, weight: 700, fill: c.slots.every((s) => s.fill >= 1) ? T.ok : T.pencil, anchor: 'end' }));
    out.push(`<line x1="${cx + 1}" y1="${cy + 44}" x2="${cx + w - 1}" y2="${cy + 44}" stroke="${T.redRule}" stroke-width="2"/>`);
    const rowH = 27;
    const room = Math.max(0, Math.floor((frontTop - (cy + 50)) / rowH));
    frontSlots(c.slots, room).forEach((s, j) => {
      const ry = cy + 50 + j * rowH;
      out.push(`<line x1="${cx + 1}" y1="${ry + rowH}" x2="${cx + w - 1}" y2="${ry + rowH}" stroke="${T.blueRule}"/>`);
      out.push(text(cx + 18, ry + 19, truncate(s.label, 92, 14, 400), { size: 14, fill: T.type2 }));
      if (s.fill >= 1) out.push(text(cx + 118, ry + 19, truncateMono(s.value, w - 136, 14), { size: 14, mono: true, fill: T.type }));
      else out.push(text(cx + 118, ry + 19, s.note ?? 'blank', { size: 14, weight: 600, fill: T.pencil, extra: ' font-style="italic"' }));
    });
  });
  // drawer front with brass label holder and pull
  const fy = frontTop;
  out.push(`<rect x="${x - 20}" y="${fy}" width="${w + 40}" height="${DR.front}" fill="${T.field}" stroke="#fff" stroke-opacity="0.18"/>`);
  const lw = 280;
  const lx = x + w / 2 - lw / 2 - 50;
  const folder = truncate(`${rep.folder}/`, 90, 14, 400);
  const fw = textWidth(folder, 14, 400) * 1.12;
  const proj = truncate(rep.project, lw - 40 - fw, 16, 800);
  out.push(`<rect x="${lx}" y="${fy + 16}" width="${lw}" height="38" rx="3" fill="${T.card}" stroke="${T.brass}" stroke-width="3"/>`);
  out.push(`<text x="${lx + 16}" y="${fy + 41}" font-size="14" fill="${T.type2}" class="m">${esc(folder)}</text>`);
  out.push(text(lx + 24 + fw, fy + 41, proj, { size: 16, weight: 800, fill: T.type }));
  out.push(`<path d="M ${lx + lw + 40} ${fy + 26} v 8 a 14 14 0 0 0 14 14 h 44 a 14 14 0 0 0 14 -14 v -8" fill="none" stroke="${T.brass}" stroke-width="4"/>`);
  if (hidden > 0) out.push(text(x + w, DR.top - 14, `+${hidden} more ${hidden === 1 ? 'card' : 'cards'}`, { size: 16, fill: T.onField2, anchor: 'end' }));
  return out.join('\n');
}
