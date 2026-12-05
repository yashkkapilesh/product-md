// Run every rule over a loaded context. Severity can be overridden or switched off per rule in config.
import { RULES } from './rules/index.js';
import { today as todayFn } from './util.js';

/**
 * @typedef {object} Finding
 * @property {string} rule      PMD0xx
 * @property {string} name      rule name
 * @property {'error'|'warning'} severity
 * @property {string} title
 * @property {string} file
 * @property {number} line
 * @property {string} message
 * @property {string} fix
 * @typedef {object} Validation
 * @property {Finding[]} findings
 * @property {number} errors
 * @property {number} warnings
 */

/**
 * @param {import('./load.js').Context} ctx
 * @param {{today?: string, staleDays?: number, rules?: Record<string, string>}} [o]
 * @returns {Validation}
 */
export function validate(ctx, o = {}) {
  const opts = { today: o.today ?? todayFn(), staleDays: o.staleDays ?? 120 };
  /** @type {Finding[]} */ const findings = [];
  for (const rule of RULES) {
    const override = o.rules?.[rule.id] ?? o.rules?.[rule.name];
    if (override === 'off') continue;
    const severity = override === 'error' || override === 'warning' ? override : rule.severity;
    for (const f of rule.check(ctx, opts)) findings.push({ rule: rule.id, name: rule.name, severity, title: rule.title, ...f });
  }
  findings.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1) || a.file.localeCompare(b.file) || a.line - b.line || a.rule.localeCompare(b.rule));
  return { findings, errors: findings.filter((f) => f.severity === 'error').length, warnings: findings.filter((f) => f.severity === 'warning').length };
}
