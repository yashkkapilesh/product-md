// The rule registry. One rule per file; add yours here (see CONTRIBUTING.md).
import productFile from './product-file.js';
import parse from './parse.js';
import requiredFields from './required-fields.js';
import fieldValues from './field-values.js';
import requiredSections from './required-sections.js';
import recommended from './recommended.js';
import personaLinks from './persona-links.js';
import metricIds from './metric-ids.js';
import betMetrics from './bet-metrics.js';
import stale from './stale.js';
import placeholder from './placeholder.js';
import decisionNumbers from './decision-numbers.js';
import ownerRole from './owner-role.js';

/** @type {import('./helpers.js').Rule[]} */
export const RULES = [productFile, parse, requiredFields, fieldValues, requiredSections, recommended, personaLinks, metricIds, betMetrics, stale, placeholder, decisionNumbers, ownerRole];
