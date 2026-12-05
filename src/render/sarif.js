// SARIF 2.1.0 for GitHub code scanning.
import { RULES } from '../rules/index.js';
import { VERSION } from '../version.js';

/**
 * @param {import('../validate.js').Validation} v
 */
export function toSarif(v) {
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: { driver: { name: 'product-md', version: VERSION, informationUri: 'https://github.com/yashkkapilesh/product-md', rules: RULES.map((r) => ({ id: r.id, name: r.name, shortDescription: { text: r.title }, fullDescription: { text: r.description }, defaultConfiguration: { level: r.severity === 'error' ? 'error' : 'warning' } })) } },
        results: v.findings.map((f) => ({ ruleId: f.rule, level: f.severity === 'error' ? 'error' : 'warning', message: { text: `${f.message} Fix: ${f.fix}` }, locations: [{ physicalLocation: { artifactLocation: { uri: f.file }, region: { startLine: Math.max(1, f.line) } } }] })),
      },
    ],
  };
}
