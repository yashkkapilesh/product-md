// Field-level checks shared by the rules, the score and the index cards.
import { isIsoDate } from './util.js';

/**
 * @param {unknown} v
 */
export function isBlank(v) {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

/** Placeholder text left over from a template. */
export const PLACEHOLDER = /\b(TODO|TBD|FIXME|XXX|lorem ipsum)\b|\?\?\?|<(?:fill|your|add|describe|replace)[^>]{0,60}>/i;

/**
 * Is the value a placeholder (template text that was never filled)?
 * @param {unknown} v
 */
export function isPlaceholder(v) {
  if (typeof v === 'string') return PLACEHOLDER.test(v);
  if (Array.isArray(v)) return v.some((x) => typeof x === 'string' && PLACEHOLDER.test(x));
  return false;
}

/**
 * Coerce numeric strings ("18,400", "41%") the way a human would read them.
 * @param {unknown} v
 * @returns {number|null}
 */
export function asNumber(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && /^-?[\d,]+(\.\d+)?%?$/.test(v.trim())) return Number(v.trim().replace(/[,%]/g, ''));
  return null;
}

/**
 * Check one value against its field spec.
 * Returns null when fine, 'blank' when empty, or a message when the value is wrong.
 * @param {import('./spec.js').FieldSpec} f
 * @param {unknown} v
 * @returns {null|'blank'|string}
 */
export function fieldProblem(f, v) {
  if (isBlank(v)) return 'blank';
  switch (f.type) {
    case 'string':
      if (typeof v !== 'string' && typeof v !== 'number') return `${f.key} should be text`;
      if (f.max && String(v).length > f.max) return `${f.key} is ${String(v).length} characters; the limit is ${f.max}`;
      return null;
    case 'date':
      return isIsoDate(v) ? null : `${f.key} "${String(v).slice(0, 30)}" is not a YYYY-MM-DD date`;
    case 'enum':
      return f.values?.includes(String(v).toLowerCase()) ? null : `${f.key} "${String(v).slice(0, 30)}" is not one of ${f.values?.join(', ')}`;
    case 'list':
      return Array.isArray(v) ? null : `${f.key} should be a list, like [a, b]`;
    case 'integer': {
      const n = asNumber(v);
      return n !== null && Number.isInteger(n) && n >= (f.min ?? -Infinity) ? null : `${f.key} should be a whole number`;
    }
    case 'number': {
      const n = asNumber(v);
      if (n === null) return `${f.key} "${String(v).slice(0, 30)}" is not a number`;
      if (f.min !== undefined && n < f.min) return `${f.key} is below ${f.min}`;
      if (f.max !== undefined && n > f.max) return `${f.key} is above ${f.max}`;
      return null;
    }
    default:
      return null;
  }
}

/** Words that mark an owner value as a role rather than a person. */
const ROLE_WORDS = /\b(pm|em|product|manager|lead|head|director|vp|chief|cpo|cto|ceo|coo|cfo|founder|design|designer|engineering|engineer|research|researcher|ops|operations|marketing|sales|support|success|growth|data|analyst|finance|legal|team|owner|group|squad|council|board|staff|principal|senior|sr|platform|tpm|po)\b/i;

/**
 * Does an owner value look like a person's name ("Dana Whitfield") rather than a role ("Group PM")?
 * @param {unknown} v
 */
export function looksLikePerson(v) {
  if (typeof v !== 'string') return false;
  const s = v.trim();
  if (ROLE_WORDS.test(s)) return false;
  return /^[A-Z][a-z'’-]+(?:\s+[A-Z][a-z'’-]+){1,2}$/.test(s) || /@/.test(s);
}
