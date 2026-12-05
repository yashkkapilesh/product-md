// The product.md v0.1 specification as data. SPEC.md, the JSON Schemas in schema/, the validator,
// the index cards and the init templates are all driven from these tables, so they cannot drift.

export const SPEC_VERSION = '0.1';
export const PRODUCT_DIR = 'product';

/**
 * @typedef {'required'|'recommended'|'optional'} Level
 * @typedef {'string'|'date'|'enum'|'list'|'number'|'integer'} FieldType
 * @typedef {object} FieldSpec
 * @property {string} key
 * @property {string} label       label typed on the index card
 * @property {FieldType} type
 * @property {Level} level
 * @property {string} description
 * @property {string[]} [values]  for enums
 * @property {number} [max]       max length (strings) or max value (numbers)
 * @property {number} [min]
 * @property {string} example
 * @typedef {object} SectionSpec
 * @property {string} heading     "## Heading" in the body (case-insensitive match)
 * @property {Level} level
 * @property {string} description
 * @property {string[]} [aliases]
 * @typedef {object} KindSpec
 * @property {string} kind
 * @property {string} title
 * @property {string} path        path inside product/ (glob-ish for folders)
 * @property {Level} level
 * @property {number} weight      share of the readiness score
 * @property {string} purpose
 * @property {FieldSpec[]} fields
 * @property {SectionSpec[]} sections
 */

export const STAGES = ['idea', 'discovery', 'build', 'beta', 'ga', 'mature', 'sunset'];
export const DECISION_STATUSES = ['proposed', 'accepted', 'superseded', 'deprecated', 'rejected'];
export const DIRECTIONS = ['up', 'down'];

/** @type {KindSpec} */
export const PRODUCT = {
  kind: 'product',
  title: 'Product',
  path: 'product.md',
  level: 'required',
  weight: 30,
  purpose: 'What the product is, for whom, and the problem it solves. The one file every agent reads first.',
  fields: [
    { key: 'name', label: 'Name', type: 'string', level: 'required', max: 80, description: 'Product name as customers know it.', example: 'Parcelpoint' },
    { key: 'one_liner', label: 'One-liner', type: 'string', level: 'required', max: 140, description: 'What it does and for whom, in one plain sentence of at most 140 characters.', example: 'Delivery slots and routing for independent grocers.' },
    { key: 'stage', label: 'Stage', type: 'enum', level: 'required', values: STAGES, description: 'Lifecycle stage.', example: 'beta' },
    { key: 'owner', label: 'Owner', type: 'string', level: 'required', max: 80, description: 'Accountable role (PM, Head of Product), not a person, so the file survives team changes.', example: 'Group PM' },
    { key: 'updated', label: 'Updated', type: 'date', level: 'required', description: 'Last reviewed, YYYY-MM-DD.', example: '2026-11-20' },
    { key: 'personas', label: 'Personas', type: 'list', level: 'recommended', description: 'Persona ids, each with a file in personas/<id>.md.', example: '[store-owner, ops-manager]' },
    { key: 'category', label: 'Category', type: 'string', level: 'optional', max: 80, description: 'Market category in plain words.', example: 'Last-mile delivery software' },
    { key: 'links', label: 'Links', type: 'list', level: 'optional', description: 'Website, docs, dashboards.', example: '[https://example.com]' },
    { key: 'spec', label: 'Spec', type: 'string', level: 'optional', description: 'product.md spec version this folder follows.', example: '0.1' },
  ],
  sections: [
    { heading: 'Problem', level: 'required', description: 'The problem, who has it, and what it costs them today.' },
    { heading: 'Solution', level: 'required', description: 'What the product does about it.', aliases: ['What it does'] },
    { heading: 'Users', level: 'required', description: 'Who uses it and who buys it.', aliases: ['Customers', 'Who it is for'] },
    { heading: 'Non-goals', level: 'recommended', description: 'What the product deliberately does not do.', aliases: ['Out of scope', 'Non goals'] },
    { heading: 'Glossary', level: 'optional', description: 'Domain words agents should use correctly.' },
  ],
};

/** @type {KindSpec} */
export const PERSONA = {
  kind: 'persona',
  title: 'Persona',
  path: 'personas/<id>.md',
  level: 'recommended',
  weight: 20,
  purpose: 'One file per persona: who they are, what they are trying to get done and what gets in the way.',
  fields: [
    { key: 'id', label: 'Id', type: 'string', level: 'required', max: 64, description: 'kebab-case id, equal to the file name.', example: 'store-owner' },
    { key: 'name', label: 'Name', type: 'string', level: 'required', max: 80, description: 'Persona name (an archetype, not a real customer).', example: 'Independent store owner' },
    { key: 'role', label: 'Role', type: 'string', level: 'required', max: 80, description: 'Job title or role.', example: 'Owner-operator' },
    { key: 'segment', label: 'Segment', type: 'string', level: 'recommended', max: 80, description: 'Market or customer segment.', example: '1 to 3 stores' },
    { key: 'share', label: 'Share', type: 'number', level: 'recommended', min: 0, max: 100, description: 'Approximate share of users or revenue, in percent.', example: '55' },
    { key: 'updated', label: 'Updated', type: 'date', level: 'recommended', description: 'Last reviewed, YYYY-MM-DD.', example: '2026-10-02' },
  ],
  sections: [
    { heading: 'Goals', level: 'required', description: 'What they are trying to get done.', aliases: ['Jobs to be done', 'Jobs'] },
    { heading: 'Pains', level: 'required', description: 'What gets in the way today.', aliases: ['Frustrations', 'Pain points'] },
    { heading: 'Quotes', level: 'recommended', description: 'Real, anonymised quotes from research, with the source.', aliases: ['Evidence'] },
  ],
};

/** @type {KindSpec} */
export const STRATEGY = {
  kind: 'strategy',
  title: 'Strategy',
  path: 'strategy.md',
  level: 'recommended',
  weight: 20,
  purpose: 'Where the product is going this horizon, the bets that get it there, and what it will not do.',
  fields: [
    { key: 'horizon', label: 'Horizon', type: 'string', level: 'required', max: 40, description: 'Period the strategy covers, e.g. 2027-H1.', example: '2027-H1' },
    { key: 'updated', label: 'Updated', type: 'date', level: 'required', description: 'Last reviewed, YYYY-MM-DD.', example: '2026-11-28' },
    { key: 'owner', label: 'Owner', type: 'string', level: 'recommended', max: 80, description: 'Accountable role.', example: 'Head of Product' },
  ],
  sections: [
    { heading: 'Vision', level: 'required', description: 'Where the product is going, in two or three sentences.' },
    { heading: 'Bets', level: 'required', description: 'A list of bets. Tie each to a metric id: "- **Bet**: why. (metric: id)".', aliases: ['Strategic bets', 'Priorities'] },
    { heading: 'Not doing', level: 'recommended', description: 'What you are deliberately not doing this horizon.', aliases: ['Non-goals', 'Not now'] },
    { heading: 'Principles', level: 'recommended', description: 'Tie-breakers for everyday trade-offs.' },
  ],
};

/** Fields of metrics.yaml. north_star and each entry of metrics use METRIC_FIELDS. */
/** @type {FieldSpec[]} */
export const METRIC_FIELDS = [
  { key: 'id', label: 'Id', type: 'string', level: 'required', max: 64, description: 'kebab-case id that strategy bets and other tools refer to.', example: 'weekly-orders' },
  { key: 'name', label: 'Name', type: 'string', level: 'required', max: 80, description: 'Human name.', example: 'Weekly delivered orders' },
  { key: 'definition', label: 'Definition', type: 'string', level: 'required', max: 400, description: 'Exactly what is counted, so two people get the same number.', example: 'Orders marked delivered, Monday to Sunday, all stores.' },
  { key: 'current', label: 'Current', type: 'number', level: 'recommended', description: 'Latest value.', example: '18400' },
  { key: 'target', label: 'Target', type: 'number', level: 'recommended', description: 'Target for the strategy horizon.', example: '30000' },
  { key: 'unit', label: 'Unit', type: 'string', level: 'recommended', max: 40, description: 'Unit of current and target.', example: 'orders/week' },
  { key: 'direction', label: 'Direction', type: 'enum', level: 'optional', values: DIRECTIONS, description: 'Whether up or down is good (default up).', example: 'up' },
  { key: 'owner', label: 'Owner', type: 'string', level: 'recommended', max: 80, description: 'Accountable role.', example: 'Growth PM' },
  { key: 'source', label: 'Source', type: 'string', level: 'recommended', max: 200, description: 'Where the number comes from (dashboard, query, table).', example: 'Looker: Orders weekly' },
];

/** @type {KindSpec} */
export const METRICS = {
  kind: 'metrics',
  title: 'Metrics',
  path: 'metrics.yaml',
  level: 'recommended',
  weight: 20,
  purpose: 'The north star and the metrics under it, with definitions, current values, targets and sources.',
  fields: [
    { key: 'updated', label: 'Updated', type: 'date', level: 'required', description: 'Last refreshed, YYYY-MM-DD.', example: '2026-11-30' },
    { key: 'north_star', label: 'North star', type: 'string', level: 'required', description: 'One metric object (same fields as a metric).', example: '(block)' },
    { key: 'metrics', label: 'Metrics', type: 'list', level: 'recommended', description: 'List of metric objects.', example: '(block)' },
  ],
  sections: [],
};

/** @type {KindSpec} */
export const DECISION = {
  kind: 'decision',
  title: 'Decision',
  path: 'decisions/NNNN-title.md',
  level: 'optional',
  weight: 10,
  purpose: 'Product decision records, one per file, numbered. Compatible with decision-ledger.',
  fields: [
    { key: 'id', label: 'No.', type: 'integer', level: 'required', min: 1, description: 'Decision number, equal to the NNNN file name prefix.', example: '7' },
    { key: 'title', label: 'Title', type: 'string', level: 'required', max: 200, description: 'The decision as a short statement.', example: 'Charge per delivery, not per seat' },
    { key: 'status', label: 'Status', type: 'enum', level: 'required', values: DECISION_STATUSES, description: 'Lifecycle status.', example: 'accepted' },
    { key: 'date', label: 'Date', type: 'date', level: 'required', description: 'Date decided, YYYY-MM-DD.', example: '2026-09-14' },
    { key: 'owner', label: 'Owner', type: 'string', level: 'recommended', max: 80, description: 'Accountable role.', example: 'PM' },
    { key: 'supersedes', label: 'Supersedes', type: 'list', level: 'optional', description: 'Numbers of decisions this one replaces.', example: '[3]' },
    { key: 'superseded_by', label: 'Superseded by', type: 'list', level: 'optional', description: 'Numbers of decisions that replace this one.', example: '[9]' },
    { key: 'tags', label: 'Tags', type: 'list', level: 'optional', description: 'Free tags.', example: '[pricing]' },
  ],
  sections: [
    { heading: 'Context', level: 'required', description: 'What forced the decision.' },
    { heading: 'Decision', level: 'required', description: 'What was decided.' },
    { heading: 'Consequences', level: 'recommended', description: 'What changes and what cost was accepted.' },
  ],
};

export const KINDS = [PRODUCT, PERSONA, METRICS, STRATEGY, DECISION];

/**
 * @param {string} kind
 * @returns {KindSpec}
 */
export function kindSpec(kind) {
  const k = KINDS.find((x) => x.kind === kind);
  if (!k) throw new Error(`unknown kind ${kind}`);
  return k;
}
