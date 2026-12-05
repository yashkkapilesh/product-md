// Markdown report (for PR comments and step summaries).
import { mdCell, pl } from '../util.js';
import { tally } from './terminal.js';

/**
 * @param {import('../report.js').Report} rep
 */
export function toMarkdown(rep) {
  const s = rep.score;
  const v = rep.validation;
  const out = [`## ${mdCell(rep.finding)}`, '', mdCell(rep.sentence), '', `**Readiness ${s.score}/100**${s.ready ? ' (product.md-ready)' : ''} · ${v.errors} ${pl(v.errors, 'error')}, ${v.warnings} ${pl(v.warnings, 'warning')}`, ''];
  out.push('| Card | File | Filled | Blank |', '| --- | --- | ---: | --- |');
  for (const c of s.cards) out.push(`| ${mdCell(c.title)} | \`${mdCell(c.file)}\` | ${c.filed ? tally(c) : 'not filed'} | ${mdCell(c.filed ? c.slots.filter((x) => x.fill < 1).map((x) => x.label).join(', ') || '-' : '-')} |`);
  out.push('', '| Part | Weight | Complete | Points |', '| --- | ---: | ---: | ---: |');
  for (const p of s.parts) out.push(`| \`${p.title}\` | ${p.weight} | ${Math.round(p.completeness * 100)}% | ${p.points} |`);
  if (v.findings.length) {
    out.push('', '### Findings', '', '| Where | Rule | Problem | Fix |', '| --- | --- | --- | --- |');
    for (const f of v.findings) out.push(`| \`${mdCell(f.file)}:${f.line}\` | ${f.severity} ${f.rule} | ${mdCell(f.message)} | ${mdCell(f.fix)} |`);
  }
  out.push('', `<sub>product-md ${rep.version} · Part of the PM tools family · github.com/yashkkapilesh/product-md</sub>`);
  return out.join('\n') + '\n';
}
