// JSON Schema (draft 2020-12) for each context file, generated from spec.js. Committed in schema/.
import { PRODUCT, PERSONA, STRATEGY, DECISION, METRICS, METRIC_FIELDS, SPEC_VERSION } from './spec.js';

const BASE = 'https://github.com/yashkkapilesh/product-md/blob/main/schema';

/**
 * @param {import('./spec.js').FieldSpec} f
 * @returns {Record<string, any>}
 */
function fieldSchema(f) {
  /** @type {Record<string, any>} */ const s = { description: f.description };
  if (f.type === 'string') Object.assign(s, { type: ['string', 'number'] }, f.max ? { maxLength: f.max } : {});
  if (f.type === 'date') Object.assign(s, { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', format: 'date' });
  if (f.type === 'enum') Object.assign(s, { type: 'string', enum: f.values });
  if (f.type === 'list') Object.assign(s, { type: 'array', items: { type: ['string', 'number'] } });
  if (f.type === 'number') Object.assign(s, { type: ['number', 'string'] }, f.min !== undefined ? { minimum: f.min } : {}, f.max !== undefined ? { maximum: f.max } : {});
  if (f.type === 'integer') Object.assign(s, { type: 'integer' }, f.min !== undefined ? { minimum: f.min } : {});
  s.examples = [f.example];
  return s;
}

/**
 * @param {import('./spec.js').FieldSpec[]} fields
 */
function objectSchema(fields) {
  return {
    type: 'object',
    required: fields.filter((f) => f.level === 'required').map((f) => f.key),
    properties: Object.fromEntries(fields.map((f) => [f.key, fieldSchema(f)])),
    additionalProperties: true,
  };
}

/**
 * @param {import('./spec.js').KindSpec} k
 * @param {string} name
 */
function mdSchema(k, name) {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `${BASE}/${name}.schema.json`,
    title: `product.md ${SPEC_VERSION}: ${k.path} front matter`,
    description: `${k.purpose} Required body sections: ${k.sections.filter((s) => s.level === 'required').map((s) => `## ${s.heading}`).join(', ') || 'none'}.`,
    ...objectSchema(k.fields),
  };
}

/** @returns {Record<string, Record<string, any>>} file name (without .schema.json) to schema */
export function schemas() {
  const metric = objectSchema(METRIC_FIELDS);
  return {
    product: mdSchema(PRODUCT, 'product'),
    persona: mdSchema(PERSONA, 'persona'),
    strategy: mdSchema(STRATEGY, 'strategy'),
    decision: mdSchema(DECISION, 'decision'),
    metrics: {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      $id: `${BASE}/metrics.schema.json`,
      title: `product.md ${SPEC_VERSION}: metrics.yaml`,
      description: METRICS.purpose,
      type: 'object',
      required: ['updated', 'north_star'],
      properties: {
        updated: fieldSchema(METRICS.fields[0]),
        north_star: { $ref: '#/$defs/metric' },
        metrics: { type: 'array', items: { $ref: '#/$defs/metric' } },
      },
      $defs: { metric },
      additionalProperties: true,
    },
  };
}
