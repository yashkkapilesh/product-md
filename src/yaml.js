// A small, safe YAML subset for metrics.yaml: block maps, block lists (of scalars or maps), inline lists,
// quoted and plain scalars, comments. No anchors, aliases, tags, multi-line scalars or documents.
// Anything outside the subset is reported as an error with a line number instead of being guessed.

/** @typedef {string|number|boolean|null|YamlValue[]|{[k: string]: YamlValue}} YamlValue */

const BANNED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * @param {string} s
 * @returns {string}
 */
function unquote(s) {
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\');
  if (s.length >= 2 && s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
  return s;
}

/**
 * Strip a trailing comment that is outside quotes.
 * @param {string} s
 */
function stripComment(s) {
  let q = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === q) q = '';
    } else if (ch === '"' || ch === "'") q = ch;
    else if (ch === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i).trimEnd();
  }
  return s;
}

/**
 * Split an inline list on commas outside quotes.
 * @param {string} s
 */
function splitList(s) {
  /** @type {string[]} */ const out = [];
  let cur = '';
  let q = '';
  for (const ch of s) {
    if (q) {
      if (ch === q) q = '';
      cur += ch;
    } else if (ch === '"' || ch === "'") {
      q = ch;
      cur += ch;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/**
 * @param {string} raw
 * @param {number} line
 * @returns {YamlValue}
 */
export function scalar(raw, line = 0) {
  const s = raw.trim();
  if (s === '' || s === '~' || s === 'null') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(s) && !/^-?0\d/.test(s)) return Number(s);
  if (s.startsWith('[')) {
    if (!s.endsWith(']')) throw new YamlError('inline list is not closed with ]', line);
    const inner = s.slice(1, -1).trim();
    return inner ? splitList(inner).map((x) => scalar(x, line)) : [];
  }
  if (s.startsWith('{')) throw new YamlError('inline maps ({...}) are not part of the product.md YAML subset; use an indented block', line);
  if (/^[&*!]/.test(s)) throw new YamlError('anchors, aliases and tags are not supported', line);
  if (/^[|>][+-]?$/.test(s)) throw new YamlError('multi-line scalars (| or >) are not supported; use one quoted line', line);
  return unquote(s);
}

export class YamlError extends Error {
  /**
   * @param {string} message
   * @param {number} line
   */
  constructor(message, line) {
    super(message);
    this.line = line;
  }
}

/**
 * @typedef {{indent: number, text: string, line: number}} Line
 */

/**
 * Parse the subset. Returns data plus the line where each top-level and nested key was found.
 * @param {string} text
 * @returns {{data: YamlValue, error: string|null, errorLine: number, lines: Record<string, number>}}
 */
export function parseYaml(text) {
  /** @type {Line[]} */ const lines = [];
  /** @type {Record<string, number>} */ const keyLines = {};
  const src = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
  try {
    src.forEach((raw, i) => {
      if (/\t/.test(raw.match(/^\s*/)?.[0] ?? '')) throw new YamlError('tabs are not allowed for indentation', i + 1);
      const t = stripComment(raw);
      if (!t.trim() || t.trim() === '---') return;
      if (t.trim() === '...') return;
      lines.push({ indent: t.length - t.trimStart().length, text: t.trim(), line: i + 1 });
    });
    let pos = 0;
    /**
     * @param {number} indent
     * @param {string} path
     * @returns {YamlValue}
     */
    const block = (indent, path) => {
      if (pos >= lines.length) return null;
      return lines[pos].text.startsWith('- ') || lines[pos].text === '-' ? list(lines[pos].indent, path) : map(lines[pos].indent, path);
    };
    /**
     * @param {number} indent
     * @param {string} path
     */
    const map = (indent, path) => {
      /** @type {{[k: string]: YamlValue}} */ const out = Object.create(null);
      while (pos < lines.length && lines[pos].indent === indent && !lines[pos].text.startsWith('- ')) {
        const ln = lines[pos];
        const m = /^("[^"]*"|'[^']*'|[A-Za-z_][\w .-]*?)\s*:(?:\s+(.*))?$/.exec(ln.text);
        if (!m) throw new YamlError(`expected "key: value", found "${ln.text.slice(0, 40)}"`, ln.line);
        const key = unquote(m[1]);
        if (BANNED_KEYS.has(key)) throw new YamlError(`key "${key}" is not allowed`, ln.line);
        if (key in out) throw new YamlError(`duplicate key "${key}"`, ln.line);
        const kp = path ? `${path}.${key}` : key;
        keyLines[kp] = ln.line;
        pos++;
        if (m[2] !== undefined && m[2].trim() !== '') out[key] = scalar(m[2], ln.line);
        else if (pos < lines.length && lines[pos].indent > indent) out[key] = block(lines[pos].indent, kp);
        else if (pos < lines.length && lines[pos].indent === indent && lines[pos].text.startsWith('- ')) out[key] = list(indent, kp);
        else out[key] = null;
      }
      if (pos < lines.length && lines[pos].indent > indent) throw new YamlError('unexpected indentation', lines[pos].line);
      return { ...out };
    };
    /**
     * @param {number} indent
     * @param {string} path
     */
    const list = (indent, path) => {
      /** @type {YamlValue[]} */ const out = [];
      while (pos < lines.length && lines[pos].indent === indent && (lines[pos].text.startsWith('- ') || lines[pos].text === '-')) {
        const ln = lines[pos];
        const rest = ln.text === '-' ? '' : ln.text.slice(2);
        const ip = `${path}[${out.length}]`;
        if (!rest.trim()) {
          pos++;
          out.push(pos < lines.length && lines[pos].indent > indent ? block(lines[pos].indent, ip) : null);
          continue;
        }
        if (/^("[^"]*"|'[^']*'|[A-Za-z_][\w .-]*?)\s*:(\s|$)/.test(rest) && !rest.startsWith('[')) {
          // "- key: value" starts a map whose other keys sit at indent + 2
          const inner = indent + 2 + (rest.length - rest.trimStart().length);
          lines[pos] = { indent: inner, text: rest.trim(), line: ln.line };
          out.push(map(inner, ip));
          continue;
        }
        out.push(scalar(rest, ln.line));
        pos++;
      }
      return out;
    };
    const data = lines.length ? block(lines[0].indent, '') : null;
    if (pos < lines.length) throw new YamlError('unexpected content (check the indentation)', lines[pos].line);
    return { data, error: null, errorLine: 0, lines: keyLines };
  } catch (e) {
    if (e instanceof YamlError) return { data: null, error: e.message, errorLine: e.line, lines: keyLines };
    throw e;
  }
}

/**
 * Quote a scalar when plain YAML would misread it.
 * @param {string} s
 */
export function yamlQuote(s) {
  if (s === '') return '""';
  if (/^[A-Za-z0-9_./()+-][\w ./()+%'-]*$/.test(s) && !/^(true|false|null|~)$|^-?\d+(\.\d+)?$|^-|\s$/.test(s)) return s;
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;
}
