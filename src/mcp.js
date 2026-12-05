// Product Context MCP server: zero-dependency, stdio, newline-delimited JSON-RPC 2.0.
// Implements initialize, notifications/initialized, ping, tools/list, tools/call.
import { createInterface } from 'node:readline';
import { relative } from 'node:path';
import { loadContext, personaId } from './load.js';
import { contextBundle, findPersona, personaText, strategyText, metricsText, logDecision } from './context.js';
import { buildReport } from './report.js';
import { DECISION_STATUSES } from './spec.js';
import { confined, today, MAX_INPUT_BYTES } from './util.js';
import { VERSION } from './version.js';

export const SUPPORTED_PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const dirProp = { dir: { type: 'string', description: 'Product context folder, relative to the server working directory (default: product). Must stay inside it.' } };

export const TOOLS = [
  {
    name: 'get_context',
    description: 'The product context bundle: what the product is, for whom, the problem, personas, strategy and bets, metrics with targets, and recent decisions, as compact Markdown. Call this first, before writing a PRD, spec, story, roadmap or analysis for this product.',
    inputSchema: { type: 'object', properties: { max_chars: { type: 'integer', minimum: 500, maximum: 100000, default: 12000 }, include: { type: 'array', items: { type: 'string', enum: ['product', 'personas', 'strategy', 'metrics', 'decisions'] } }, ...dirProp } },
  },
  {
    name: 'get_persona',
    description: 'One persona (goals, pains, quotes) by id, or by a word in its name, role or segment. Without a query, lists every persona id and name.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Persona id (e.g. store-owner) or a word in its name or role.' }, ...dirProp } },
  },
  {
    name: 'get_strategy',
    description: 'The current strategy: horizon, vision, bets (with the metric each should move), what the team is not doing, and principles.',
    inputSchema: { type: 'object', properties: { ...dirProp } },
  },
  {
    name: 'get_metrics',
    description: 'The north star and the metrics under it: definitions, current values, targets, units, owners and sources, from metrics.yaml.',
    inputSchema: { type: 'object', properties: { ...dirProp } },
  },
  {
    name: 'log_decision',
    description: 'Record a product decision the user has confirmed, as product/decisions/NNNN-title.md (next free number, decision-ledger compatible). Use dry_run to preview.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', maxLength: 200 },
        decision: { type: 'string', description: 'What was decided, in one or two sentences.' },
        context: { type: 'string', description: 'What forced the decision.' },
        consequences: { type: 'string', description: 'What changes and what cost was accepted.' },
        owner: { type: 'string', description: 'Accountable role (PM, Head of Product), not a person.' },
        status: { type: 'string', enum: DECISION_STATUSES, default: 'accepted' },
        date: { type: 'string', description: 'YYYY-MM-DD (default: today).' },
        tags: { type: 'array', items: { type: 'string' }, maxItems: 12 },
        supersedes: { type: 'array', items: { type: 'integer', minimum: 1 }, maxItems: 12 },
        dry_run: { type: 'boolean', default: false },
        ...dirProp,
      },
      required: ['title', 'decision'],
    },
  },
  {
    name: 'validate_context',
    description: 'Check the product context folder against the product.md spec: readiness score out of 100, ready or not, index cards with blank fields, and findings with fixes.',
    inputSchema: { type: 'object', properties: { ...dirProp } },
  },
];

/**
 * @param {unknown} v
 * @param {number} [max]
 */
const s = (v, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');

/**
 * Load the context for a tool call, keeping `dir` inside cwd.
 * @param {any} args
 * @param {string} cwd
 */
function ctxFor(args, cwd) {
  const dir = confined(cwd, s(args?.dir, 500) || 'product');
  return loadContext(cwd, relative(cwd, dir) || '.');
}

/**
 * @param {string} text
 * @param {any} [structured]
 */
const ok = (text, structured) => ({ content: [{ type: 'text', text }], ...(structured ? { structuredContent: structured } : {}) });

/**
 * Execute a tool. Returns an MCP CallToolResult.
 * @param {string} name
 * @param {any} args
 * @param {{cwd?: string, env?: Record<string,string|undefined>}} [o]
 */
export function callTool(name, args, o = {}) {
  const cwd = o.cwd ?? process.cwd();
  try {
    const ctx = ctxFor(args, cwd);
    const none = () => ({ content: [{ type: 'text', text: `No product context at ${ctx.rel}/. Run "npx product-md init" in the repository.` }], isError: true });
    switch (name) {
      case 'get_context': {
        if (!ctx.found) return none();
        const include = Array.isArray(args?.include) ? args.include.map(String) : undefined;
        const b = contextBundle(ctx, { maxChars: Math.min(100000, Math.max(500, Number(args?.max_chars) || 12000)), include });
        return ok(b.text, { chars: b.chars, tokens: b.tokens, truncated: b.truncated });
      }
      case 'get_persona': {
        if (!ctx.found) return none();
        const q = s(args?.query, 200);
        if (!q) {
          const list = ctx.personas.map((p) => ({ id: personaId(p), name: p.data.name ?? null, role: p.data.role ?? null }));
          return ok(list.length ? list.map((p) => `${p.id}: ${p.name ?? ''}${p.role ? ` (${p.role})` : ''}`).join('\n') : 'No personas filed.', { personas: list });
        }
        const p = findPersona(ctx, q);
        if (!p) return { content: [{ type: 'text', text: `No persona matches "${q}". Known: ${ctx.personas.map(personaId).join(', ') || 'none'}.` }], isError: true };
        return ok(personaText(p), { id: personaId(p), file: p.file, frontMatter: p.data, markdown: p.text });
      }
      case 'get_strategy': {
        if (!ctx.strategy.exists) return { content: [{ type: 'text', text: `No strategy.md in ${ctx.rel}/.` }], isError: true };
        return ok(strategyText(ctx), { file: ctx.strategy.file, frontMatter: ctx.strategy.data, markdown: ctx.strategy.text });
      }
      case 'get_metrics': {
        if (!ctx.metrics.exists) return { content: [{ type: 'text', text: `No metrics.yaml in ${ctx.rel}/.` }], isError: true };
        if (ctx.metrics.error) return { content: [{ type: 'text', text: `metrics.yaml cannot be read: ${ctx.metrics.error} (line ${ctx.metrics.errorLine}).` }], isError: true };
        return ok(metricsText(ctx), { file: ctx.metrics.file, ...ctx.metrics.data });
      }
      case 'log_decision': {
        if (!ctx.found) return none();
        const list = (/** @type {any} */ v, /** @type {number} */ m) => (Array.isArray(v) ? v.slice(0, m) : []);
        const r = logDecision(
          ctx,
          {
            title: s(args?.title, 200),
            decision: s(args?.decision),
            context: s(args?.context),
            consequences: s(args?.consequences),
            owner: s(args?.owner, 80),
            status: s(args?.status, 20) || 'accepted',
            date: s(args?.date, 10) || today(o.env),
            tags: list(args?.tags, 12).map((x) => s(x, 40)).filter(Boolean),
            supersedes: list(args?.supersedes, 12).filter((x) => Number.isInteger(x) && x > 0),
          },
          { dryRun: !!args?.dry_run },
        );
        return ok(`${r.written ? 'Wrote' : 'Would write'} ${r.file}\n\n${r.content}`, r);
      }
      case 'validate_context': {
        const rep = buildReport(ctx, { today: today(o.env) });
        const v = rep.validation;
        const text = [`${rep.score.score}/100, ${rep.score.ready ? 'product.md-ready' : 'not ready'}. ${rep.finding}.`, ...v.findings.map((f) => `${f.file}:${f.line} ${f.severity} ${f.rule} ${f.message} Fix: ${f.fix}`)].join('\n');
        return ok(text, { score: rep.score.score, ready: rep.score.ready, errors: v.errors, warnings: v.warnings, findings: v.findings, cards: rep.score.cards });
      }
      default:
        return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true };
    }
  } catch (e) {
    return { content: [{ type: 'text', text: `Error: ${/** @type {Error} */ (e).message}` }], isError: true };
  }
}

/**
 * Handle one JSON-RPC message. Returns a response, or null for notifications.
 * @param {any} msg
 * @param {{cwd?: string, env?: Record<string,string|undefined>}} [o]
 */
export function handleMessage(msg, o = {}) {
  const isReq = msg && typeof msg === 'object' && msg.jsonrpc === '2.0' && typeof msg.method === 'string';
  if (!isReq) return { jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32600, message: 'Invalid Request' } };
  const notification = !('id' in msg);
  const reply = (/** @type {any} */ result) => (notification ? null : { jsonrpc: '2.0', id: msg.id, result });
  const fail = (/** @type {number} */ code, /** @type {string} */ message) => (notification ? null : { jsonrpc: '2.0', id: msg.id, error: { code, message } });
  switch (msg.method) {
    case 'initialize': {
      const asked = msg.params?.protocolVersion;
      return reply({
        protocolVersion: SUPPORTED_PROTOCOLS.includes(asked) ? asked : SUPPORTED_PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'product-md', version: VERSION },
        instructions: 'Product Context server for the product.md spec. Call get_context before writing anything about this product; use get_persona, get_strategy and get_metrics for detail; log decisions only after the user confirms them. Read-only except log_decision. No network access.',
      });
    }
    case 'notifications/initialized':
    case 'notifications/cancelled':
      return null;
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools: TOOLS });
    case 'tools/call': {
      const name = msg.params?.name;
      if (typeof name !== 'string' || !TOOLS.some((t) => t.name === name)) return fail(-32602, `Unknown tool: ${name}`);
      return reply(callTool(name, msg.params?.arguments ?? {}, o));
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}

/**
 * Run the stdio server until stdin closes.
 * @param {{input?: NodeJS.ReadableStream, output?: NodeJS.WritableStream, cwd?: string}} [o]
 * @returns {Promise<void>}
 */
export function serve(o = {}) {
  const input = o.input ?? process.stdin;
  const output = o.output ?? process.stdout;
  const rl = createInterface({ input, crlfDelay: Infinity });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    if (line.length > MAX_INPUT_BYTES) {
      output.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Message too large' } }) + '\n');
      return;
    }
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      output.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
      return;
    }
    const res = handleMessage(msg, { cwd: o.cwd });
    if (res) output.write(JSON.stringify(res) + '\n');
  });
  return new Promise((done) => rl.on('close', () => done()));
}
