import { enhanceHtml } from './presentation.js';
// Self-contained, XSS-safe HTML report drawn as a library catalogue drawer of index cards.
import { esc, pl, prettyDate } from '../util.js';
import { VERSION } from '../version.js';
import { fontFaces, SANS, MONO } from './fonts.js';
import { LIGHT, DARK } from './theme.js';
import { RULES } from '../rules/index.js';
import { READY_AT } from '../score.js';
import { tally } from './terminal.js';

/** @typedef {import('../report.js').Report} Report */
/** @typedef {import('../score.js').Card} Card */

export const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";

/**
 * One index card.
 * @param {Card} c
 */
export function indexCard(c) {
  const file = c.file.split('/').slice(1).join('/') || c.file;
  if (!c.filed) {
    return `<article class="ic missing" aria-label="${esc(`${file} not filed`)}"><p class="call">${esc(c.call)}</p><h3>${esc(c.title)}</h3><p class="nf">Not filed</p><p class="path"><code>${esc(file)}</code></p><p class="hint">A blank slot in the drawer. ${c.kind === 'persona' ? 'Listed in product.md, but no file yet.' : 'Scaffold it with <code>product-md init</code>.'}</p></article>`;
  }
  const rows = c.slots
    .map((s) => {
      const val = s.fill >= 1 ? `<dd>${esc(s.value)}</dd>` : s.value && s.note !== 'template text' ? `<dd class="part">${esc(s.value)} <span class="pen">${esc(s.note ?? 'blank')}</span></dd>` : `<dd class="blank"><span class="pen">${esc(s.note ?? 'blank')}</span></dd>`;
      return `<div class="row"><dt>${esc(s.label)}</dt>${val}</div>`;
    })
    .join('');
  const full = c.slots.every((s) => s.fill >= 1);
  return `<article class="ic${full ? ' full' : ''}" aria-label="${esc(`${c.title}, ${file}, ${tally(c)} fields filled`)}"><header><p class="call">${esc(c.call)}</p><p class="file"><code>${esc(file)}</code></p><h3>${esc(c.title)}</h3><p class="tally">${esc(tally(c).replace('/', ' of '))}</p></header><dl>${rows}</dl><i class="hole" aria-hidden="true"></i></article>`;
}

/**
 * The drawer: the picture.
 * @param {Report} rep
 */
export function drawer(rep) {
  const s = rep.score;
  return `<figure class="drawer" aria-label="${esc(`Catalogue drawer: ${s.filed} of ${s.cards.length} cards filed, ${s.blank} fields blank`)}">
<div class="tray">${s.cards.map(indexCard).join('')}</div>
<div class="front" aria-hidden="true"><div class="holder"><span>${esc(rep.folder)}/</span><b>${esc(rep.project)}</b></div><div class="pull"></div></div>
</figure>`;
}

/**
 * @param {Report} rep
 */
function partsBlock(rep) {
  const rows = rep.score.parts
    .map((p) => `<tr><td><code>${esc(p.title)}</code></td><td class="bar"><span class="track"><i style="width:${Math.round(p.completeness * 100)}%"></i></span></td><td class="num">${Math.round(p.completeness * 100)}%</td><td class="num">${p.weight}</td><td class="num">${esc(p.points)}</td></tr>`)
    .join('');
  return `<section class="block" aria-labelledby="h-score"><h2 id="h-score">How the ${rep.score.score} adds up</h2>
<p class="intro">Each file is worth a share of 100. Its share is multiplied by how many of its fields are filled with real, valid values (template text counts as blank). Ready means ${READY_AT} or more with no errors.</p>
<div class="scroll"><table class="data parts"><thead><tr><th scope="col">File</th><th scope="col" class="bar">Filled</th><th scope="col" class="num">Complete</th><th scope="col" class="num">Weight</th><th scope="col" class="num">Points</th></tr></thead><tbody>${rows}<tr class="total"><td>Readiness</td><td></td><td></td><td class="num">100</td><td class="num">${rep.score.score}</td></tr></tbody></table></div></section>`;
}

/**
 * @param {Report} rep
 */
function findingsBlock(rep) {
  const v = rep.validation;
  if (!v.findings.length) return `<section class="block" aria-labelledby="h-find"><h2 id="h-find">Checks</h2><p class="empty">Every file passes all ${RULES.length} checks.</p></section>`;
  /** @type {Map<string, import('../validate.js').Finding[]>} */ const g = new Map();
  for (const f of v.findings) g.set(f.rule, [...(g.get(f.rule) ?? []), f]);
  const order = RULES.map((r) => r.id);
  const groups = [...g]
    .sort((a, b) => (a[1][0].severity === b[1][0].severity ? 0 : a[1][0].severity === 'error' ? -1 : 1) || order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([id, fs]) => {
      const rule = RULES.find((r) => r.id === id);
      return `<section class="group"><h3>${esc(fs[0].title)} <span class="n">${fs.length}</span>${fs[0].severity === 'error' ? ' <span class="sev">error</span>' : ''}</h3><p class="why">${esc(rule?.description ?? '')}</p><ol class="findings">${fs
        .map((f) => `<li><code class="ref">${esc(f.file.split('/').slice(1).join('/') || f.file)}:${esc(f.line)}</code><div class="what"><p>${esc(f.message)}</p><p class="fix"><b>Fix:</b> ${esc(f.fix)}</p></div><code class="rid">${esc(f.rule)}</code></li>`)
        .join('')}</ol></section>`;
    })
    .join('');
  return `<section class="block" aria-labelledby="h-find"><h2 id="h-find">What to fix <span class="n">${v.errors} ${pl(v.errors, 'error')}, ${v.warnings} ${pl(v.warnings, 'warning')}</span></h2>
<p class="intro">Errors break the spec and block the ready badge. Warnings are gaps an agent will notice. Each points at the file and line to edit.</p>${groups}</section>`;
}

/**
 * @param {Report} rep
 */
function bundleBlock(rep) {
  const b = rep.bundle;
  return `<section class="block" aria-labelledby="h-ctx"><h2 id="h-ctx">What an agent reads</h2>
<p class="intro">The MCP tool <code>get_context</code> and <code>product-md context</code> return this bundle: ${b.chars.toLocaleString('en-US')} characters, about ${b.tokens.toLocaleString('en-US')} tokens. It is built from the files above, in a fixed order, so every agent and sibling tool starts from the same facts.</p>
<div class="scroll code"><pre>${esc(b.text)}</pre></div></section>`;
}

/**
 * @param {typeof LIGHT} t
 */
function vars(t) {
  return Object.entries(t)
    .map(([k, v]) => `--${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${v}`)
    .join(';');
}

/**
 * Self-contained HTML report.
 * @param {Report} rep
 */
function raw_toHtml(rep) {
  const figs = rep.figures.map((f, i) => `<div class="fig${i === 0 ? ' hero' : ''}"><b>${esc(f.value)}${i === 0 ? '<small>/100</small>' : ''}</b><span>${esc(f.label)}</span></div>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(rep.finding)}: ${esc(rep.project)} (product-md)</title>
<style>
${fontFaces()}
:root{${vars(LIGHT)};color-scheme:light}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${vars(DARK)};color-scheme:dark}}
:root[data-theme="dark"]{${vars(DARK)};color-scheme:dark}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:400 16px/1.55 ${SANS};font-feature-settings:"tnum" 0}
code,pre{font-family:${MONO};font-size:13px}
.wrap{max-width:1120px;margin:0 auto;padding:0 max(5vw,16px)}
.wrap>*{min-width:0}
.band{background:var(--field);color:var(--on-field);padding:48px 0 0}
.meta{margin:0 0 16px;font-size:16px;color:var(--on-field2)}
.meta b{color:var(--on-field);font-weight:700}
.meta code{color:var(--on-field);font-size:14px}
h1{margin:0;font-size:clamp(36px,5.2vw,52px);line-height:1.05;letter-spacing:-0.02em;font-weight:800;max-width:20ch;text-wrap:balance}
.lede{margin:16px 0 0;max-width:68ch;color:var(--on-field2);font-size:16px}
.figs{display:flex;flex-wrap:wrap;align-items:flex-end;margin:32px 0 40px}
.fig{display:flex;flex-direction:column;padding:0 32px;border-left:1px solid rgba(255,255,255,.28);min-width:0}
.fig:first-child{padding-left:0;border-left:0}
.fig b{font-size:44px;line-height:1;font-weight:800;letter-spacing:-0.02em;font-variant-numeric:tabular-nums}
.fig.hero b{font-size:96px;font-weight:900;letter-spacing:-0.04em}
.fig b small{font-size:28px;font-weight:700;letter-spacing:0;margin-left:4px;color:var(--on-field2)}
.fig span{margin-top:8px;font-size:13px;color:var(--on-field2)}
.drawer{margin:0;background:var(--field-deep);border-radius:6px 6px 0 0;padding:24px 24px 0;box-shadow:inset 0 2px 0 rgba(0,0,0,.18)}
.tray{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:20px;align-items:start;padding-bottom:28px}
.tray>*{min-width:0}
.ic{position:relative;background:var(--card);color:var(--type);border:1px solid var(--card-edge);border-radius:4px;padding:14px 18px 40px}
.ic header{display:grid;grid-template-columns:1fr auto;column-gap:12px;border-bottom:2px solid var(--red-rule);padding-bottom:8px;margin-bottom:4px}
.ic .call,.ic .file,.ic .tally{margin:0;font-size:13px;color:var(--type2)}
.ic .file{text-align:right;overflow-wrap:anywhere}
.ic .file code{font-size:13px;color:var(--type2)}
.ic h3{margin:4px 0 0;font-size:22px;line-height:1.15;font-weight:800;letter-spacing:-0.01em;overflow-wrap:anywhere}
.ic .tally{align-self:end;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.ic.full .tally{color:${LIGHT.ok};font-weight:700}
.ic dl{margin:0;background-image:repeating-linear-gradient(to bottom,transparent 0,transparent 25px,var(--blue-rule) 25px,var(--blue-rule) 26px)}
.ic .row{display:grid;grid-template-columns:96px 1fr;column-gap:12px;min-height:26px;align-items:baseline}
.ic dt{font-size:13px;line-height:26px;color:var(--type2)}
.ic dd{margin:0;font:400 13px/26px ${MONO};color:var(--type);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.pen{font:italic 600 13px/26px ${SANS};color:var(--pencil);border-bottom:1.5px solid var(--pencil);padding:0 2px}
.ic dd.blank .pen{display:inline-block;min-width:60%}
.hole{position:absolute;left:50%;bottom:12px;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:var(--field-deep);box-shadow:inset 0 1px 2px rgba(0,0,0,.45)}
.ic.missing{background:transparent;background-image:none;border:2px dashed rgba(255,255,255,.42);color:var(--on-field);min-height:220px;padding:14px 18px}
.ic.missing .call{color:var(--on-field2)}
.ic.missing h3{color:var(--on-field)}
.ic.missing .nf{margin:16px 0 4px;font-size:28px;font-weight:800;letter-spacing:-0.01em}
.ic.missing .path{margin:0}
.ic.missing code{color:var(--on-field)}
.ic.missing .hint{margin:12px 0 0;font-size:13px;color:var(--on-field2);max-width:34ch}
.front{display:flex;align-items:center;justify-content:center;gap:24px;margin:0 -24px;padding:18px 24px;background:var(--field);border-top:1px solid rgba(255,255,255,.18)}
.holder{display:flex;gap:12px;align-items:baseline;background:var(--card);color:var(--type);border:3px solid var(--brass);border-radius:3px;padding:6px 16px;box-shadow:inset 0 0 0 1px var(--brass-deep);max-width:100%;min-width:0}
.holder span{font:400 13px ${MONO};color:var(--type2)}
.holder b{font-size:16px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pull{width:72px;height:14px;border-radius:0 0 18px 18px;border:3px solid var(--brass);border-top:0;flex:none}
main{padding:56px 0 24px}
.block{margin:0 0 56px}
h2{margin:0 0 8px;font-size:24px;line-height:1.2;font-weight:700;letter-spacing:-0.01em}
h2 .n,h3 .n{font-weight:400;color:var(--ink2)}
.intro{margin:0 0 24px;max-width:70ch;color:var(--ink2)}
.scroll{overflow-x:auto;max-width:100%}
table.data{border-collapse:collapse;width:100%;min-width:520px}
.data th,.data td{text-align:left;padding:10px 12px 10px 0;border-bottom:1px solid var(--rule);vertical-align:baseline}
.data th{font-size:13px;font-weight:600;color:var(--ink2)}
.data .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.data td.bar{width:40%}
.track{display:block;height:10px;background:var(--rule);border-radius:1px;overflow:hidden}
.track i{display:block;height:100%;background:var(--field)}
.data tr.total td{font-weight:800;border-bottom:0;border-top:2px solid var(--ink)}
.group{margin:0 0 32px}
h3{margin:0 0 4px;font-size:16px;font-weight:700}
.sev{font-size:13px;font-weight:700;color:var(--err)}
.why{margin:0 0 8px;font-size:13px;color:var(--ink2);max-width:80ch}
.findings{list-style:none;margin:0;padding:0}
.findings li{display:grid;grid-template-columns:minmax(0,260px) 1fr auto;gap:16px;padding:10px 0;border-top:1px solid var(--rule)}
.findings li>*{min-width:0}
.ref{overflow-wrap:anywhere;color:var(--ink2)}
.what p{margin:0}
.what .fix{color:var(--ink2);font-size:15px}
.rid{color:var(--ink2)}
.code{border:1px solid var(--rule);border-radius:4px;max-height:440px;overflow:auto}
pre{margin:0;padding:16px 20px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}
.empty{color:var(--ink2)}
footer{border-top:1px solid var(--rule);padding:20px 0 40px;font-size:13px;color:var(--ink2)}
footer p{margin:0 0 4px}
footer b{color:var(--ink);font-weight:700}
@media (max-width:720px){
.band{padding-top:32px}
.figs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));row-gap:20px}
.fig{padding:0 10px}
.fig b{font-size:32px}
.fig.hero b{font-size:72px}
.fig.hero{grid-column:1/-1;padding:0;border:0}
.fig:nth-child(2){padding-left:0;border-left:0}
.drawer{padding:16px 12px 0;margin:0 calc(-1 * max(5vw,16px));border-radius:0}
.front{margin:0 -12px}
.tray{grid-template-columns:1fr;gap:16px}
.findings li{grid-template-columns:1fr}
.rid{display:none}
table.parts{min-width:0}
.parts .bar{display:none}
}
@media (prefers-reduced-motion: reduce){*{transition:none!important}}
</style>
</head>
<body>
<header class="band">
<div class="wrap">
<p class="meta">product.md readiness for <b>${esc(rep.project)}</b>, <code>${esc(rep.folder)}/</code>, ${esc(prettyDate(rep.date))}</p>
<h1>${esc(rep.finding)}</h1>
<p class="lede">${esc(rep.sentence)}</p>
<div class="figs">${figs}</div>
${drawer(rep)}
</div>
</header>
<main class="wrap">
${partsBlock(rep)}
${findingsBlock(rep)}
${bundleBlock(rep)}
</main>
<footer class="wrap">
<p><b>product-md</b> ${esc(VERSION)} · Part of the PM tools family · github.com/yashkkapilesh/product-md</p>
<p>Generated locally from the files in <code>${esc(rep.folder)}/</code>. Nothing was sent anywhere.</p>
</footer>
</body>
</html>
`;
}

export function toHtml(...args) { return enhanceHtml(raw_toHtml(...args)); }
