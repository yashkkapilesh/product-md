// `product-md init`: scaffold /product/ from the spec. Interactive prompts, or --yes for defaults.
// Never overwrites a file unless force is set.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { stringifyFrontMatter } from './frontmatter.js';
import { yamlQuote } from './yaml.js';
import { STAGES, SPEC_VERSION } from './spec.js';
import { slugify } from './util.js';

/**
 * @typedef {object} InitAnswers
 * @property {string} name
 * @property {string} oneLiner
 * @property {string} stage
 * @property {string} owner
 * @property {string[]} personas  ids
 * @property {string} date
 */

/** Files `init` can create, keyed by --only names. */
export const PARTS = ['product', 'personas', 'metrics', 'strategy', 'decisions'];

/**
 * @param {string} id
 */
const titleOf = (id) => id.split('-').map((w) => w[0]?.toUpperCase() + w.slice(1)).join(' ');

/**
 * The files to write, relative to the product folder.
 * @param {InitAnswers} a
 * @param {{only?: string[]}} [o]
 * @returns {{path: string, content: string}[]}
 */
export function templates(a, o = {}) {
  const only = new Set(o.only?.length ? o.only : PARTS);
  /** @type {{path: string, content: string}[]} */ const out = [];
  if (only.has('product')) {
    out.push({
      path: 'product.md',
      content: `${stringifyFrontMatter({ name: a.name, one_liner: a.oneLiner, stage: a.stage, owner: a.owner, updated: a.date, personas: a.personas, spec: SPEC_VERSION }, ['name', 'one_liner', 'stage', 'owner', 'updated', 'personas', 'spec'])}
# ${a.name}

## Problem

TODO: The problem, who has it, and what it costs them today. Two or three sentences with a number if you have one.

## Solution

TODO: What ${a.name} does about it, in plain words.

## Users

- TODO: Who buys it.
- TODO: Who uses it every day.

## Non-goals

- TODO: Something ${a.name} deliberately does not do.

## Glossary

- **Term**: what it means here.
`,
    });
  }
  if (only.has('personas')) {
    for (const id of a.personas) {
      out.push({
        path: `personas/${id}.md`,
        content: `${stringifyFrontMatter({ id, name: titleOf(id), role: 'TODO', segment: '', share: '', updated: a.date }, ['id', 'name', 'role', 'segment', 'share', 'updated'])}
# ${titleOf(id)}

## Goals

- TODO: What they are trying to get done.

## Pains

- TODO: What gets in the way today.

## Quotes

- TODO: A real, anonymised quote from research, with the source and month.
`,
      });
    }
  }
  if (only.has('metrics')) {
    const q = yamlQuote;
    out.push({
      path: 'metrics.yaml',
      content: `# ${a.name} metrics. Spec: product.md ${SPEC_VERSION}, metrics.yaml.
updated: ${a.date}

north_star:
  id: north-star
  name: ${q('TODO: the one number that shows customers get value')}
  definition: ${q('TODO: exactly what is counted, and over which period')}
  current:
  target:
  unit:
  owner: ${q(a.owner)}
  source:

metrics:
  - id: activation-rate
    name: Activation rate
    definition: ${q('TODO: share of new accounts that reach the first moment of value within 14 days')}
    current:
    target:
    unit: "%"
    owner: ${q(a.owner)}
    source:
`,
    });
  }
  if (only.has('strategy')) {
    const y = Number(a.date.slice(0, 4)) + (Number(a.date.slice(5, 7)) > 6 ? 1 : 0);
    const h = Number(a.date.slice(5, 7)) > 6 ? 'H1' : 'H2';
    out.push({
      path: 'strategy.md',
      content: `${stringifyFrontMatter({ horizon: `${y}-${h}`, updated: a.date, owner: a.owner }, ['horizon', 'updated', 'owner'])}
# Strategy

## Vision

TODO: Where ${a.name} is going, in two or three sentences.

## Bets

- **TODO bet**: why you believe it. (metric: activation-rate)

## Not doing

- TODO: What you are deliberately not doing this horizon.

## Principles

- TODO: A tie-breaker for everyday trade-offs.
`,
    });
  }
  if (only.has('decisions')) {
    out.push({
      path: 'decisions/0001-keep-product-context-in-the-repo.md',
      content: `${stringifyFrontMatter({ id: 1, title: 'Keep product context in the repo', status: 'accepted', date: a.date, owner: a.owner, tags: ['process'] }, ['id', 'title', 'status', 'date', 'owner', 'tags'])}
# 0001. Keep product context in the repo

## Context

Agents and teammates kept asking the same questions about who ${a.name} is for and what we are optimising.
The answers lived in slides and chat threads, and drifted.

## Decision

We keep product context in \`product/\`, following the product.md ${SPEC_VERSION} spec, and review it when the
strategy changes.

## Consequences

Updating product/ becomes part of planning. Agents can read it through the product-md MCP server.
`,
    });
  }
  return out;
}

/**
 * Default answers (used by --yes and as prompt defaults).
 * @param {string} folderName
 * @param {string} date
 * @param {Partial<InitAnswers>} [given]
 * @returns {InitAnswers}
 */
export function defaults(folderName, date, given = {}) {
  const name = given.name || titleOf(slugify(folderName || 'my-product'));
  return {
    name,
    oneLiner: given.oneLiner || `TODO: what ${name} does, for whom, in one sentence`,
    stage: given.stage && STAGES.includes(given.stage) ? given.stage : 'discovery',
    owner: given.owner || 'PM',
    personas: given.personas?.length ? given.personas.map((p) => slugify(p, 40)) : ['primary-user'],
    date,
  };
}

/**
 * Write the scaffold. Existing files are kept unless force.
 * @param {string} dir absolute product folder
 * @param {{path: string, content: string}[]} files
 * @param {{force?: boolean, dryRun?: boolean}} [o]
 */
export function writeScaffold(dir, files, o = {}) {
  /** @type {string[]} */ const written = [];
  /** @type {string[]} */ const kept = [];
  for (const f of files) {
    const p = join(dir, f.path);
    if (existsSync(p) && !o.force) {
      kept.push(f.path);
      continue;
    }
    if (!o.dryRun) {
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, f.content);
    }
    written.push(f.path);
  }
  return { written, kept };
}
