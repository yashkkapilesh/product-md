// Stable JSON shape for CI and other tools.
/**
 * @param {import('../report.js').Report} rep
 */
export function toJson(rep) {
  const s = rep.score;
  return {
    tool: rep.tool,
    version: rep.version,
    spec: '0.1',
    project: rep.project,
    folder: rep.folder,
    date: rep.date,
    score: s.score,
    ready: s.ready,
    finding: rep.finding,
    errors: rep.validation.errors,
    warnings: rep.validation.warnings,
    parts: s.parts,
    cards: s.cards,
    findings: rep.validation.findings,
    context: { chars: rep.bundle.chars, tokens: rep.bundle.tokens },
  };
}
