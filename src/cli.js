// Command-line interface. All I/O goes through opts so tests can drive it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { loadContext } from './load.js';
import { buildReport } from './report.js';
import { contextBundle, findPersona, personaText, strategyText, metricsText, logDecision } from './context.js';
import { templates, defaults, writeScaffold, PARTS } from './init.js';
import { schemas } from './schema.js';
import { llmReview, promptFor } from './llm.js';
import { serve } from './mcp.js';
import { toTerminal, validateTerminal, toMarkdown, toJson, toSarif, toHtml, toSvg, badge } from './render/index.js';
import { STAGES } from './spec.js';
import { confined, today, isIsoDate } from './util.js';
import { VERSION } from './version.js';

export const PKG_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DEMO_ROOT = join(PKG_ROOT, 'examples', 'parcelpoint');

const HELP = `product-md ${VERSION}: product.md, the product context standard for agents

Usage:
  product-md init                 [--dir product] [--yes] [--force] [--dry-run] [--only product,personas,metrics,strategy,decisions]
                                  [--name N] [--one-liner T] [--stage S] [--owner ROLE] [--personas a,b]
  product-md validate             [--dir product] [--format terminal|json|md|sarif] [-o FILE]
                                  [--fail-under N] [--max-warnings N] [--llm] [--dry-run]
  product-md report               [--dir product] [--format terminal|html|md|json] [-o FILE] [--card FILE] [--badge]
  product-md context              [--dir product] [--max-chars N] [--include product,personas,strategy,metrics,decisions]
  product-md get <product|persona|strategy|metrics> [query]
  product-md log-decision "<title>" --decision T [--context T] [--consequences T] [--owner ROLE]
                                  [--status S] [--date YYYY-MM-DD] [--tags a,b] [--supersedes 3,4] [--dry-run]
  product-md schema [product|persona|metrics|strategy|decision] [--out DIR]
  product-md demo                 [--out DIR]
  product-md mcp                  Product Context MCP server over stdio

Options:
  --config FILE    JSON config (default .product-md.json): {"dir", "staleDays", "rules"}
  --today DATE     reference date for staleness (or PRODUCT_MD_TODAY)
  --no-color       plain output (NO_COLOR is respected)
  -h, --help       this help;  -v, --version

Exit codes: 0 ok, 1 not ready (errors, --fail-under, --max-warnings), 2 usage or input error.
Docs: https://github.com/yashkkapilesh/product-md`;

/**
 * @typedef {object} Opts
 * @property {string} [cwd]
 * @property {boolean} [color]
 * @property {Record<string,string|undefined>} [env]
 * @property {(s: string) => void} [out]
 * @property {(s: string) => void} [err]
 * @property {NodeJS.ReadableStream} [input]
 * @property {typeof fetch} [fetchImpl]
 */

const BOOL = new Set(['yes', 'force', 'dry-run', 'badge', 'llm', 'no-color', 'help', 'version', 'verbose']);

/**
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  /** @type {string[]} */ const pos = [];
  /** @type {Record<string, string|boolean>} */ const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h') flags.help = true;
    else if (a === '-v') flags.version = true;
    else if (a === '-o') flags.out = argv[++i] ?? '';
    else if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const key = eq > 0 ? a.slice(2, eq) : a.slice(2);
      if (eq > 0) flags[key] = a.slice(eq + 1);
      else if (BOOL.has(key)) flags[key] = true;
      else {
        const v = argv[i + 1];
        if (v === undefined || v.startsWith('--')) throw new Error(`--${key} needs a value`);
        flags[key] = v;
        i++;
      }
    } else pos.push(a);
  }
  return { pos, flags };
}

/**
 * @param {string|boolean|undefined} v
 */
const list = (v) => (typeof v === 'string' ? v.split(',').map((x) => x.trim()).filter(Boolean) : []);

/**
 * @param {string} cwd
 * @param {string|boolean|undefined} file
 */
function loadConfig(cwd, file) {
  const p = typeof file === 'string' ? resolve(cwd, file) : join(cwd, '.product-md.json');
  if (!existsSync(p)) {
    if (typeof file === 'string') throw new Error(`config not found: ${file}`);
    return {};
  }
  const c = JSON.parse(readFileSync(p, 'utf8'));
  return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
}

/**
 * Ask questions on a TTY (or the given input stream).
 * @param {NodeJS.ReadableStream} input
 * @param {(s: string) => void} write
 * @param {{key: string, q: string, def: string}[]} qs
 */
async function ask(input, write, qs) {
  const rl = createInterface({ input, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  /** @type {Record<string, string>} */ const out = {};
  for (const { key, q, def } of qs) {
    write(`${q}${def ? ` (${def})` : ''}: `);
    const r = await lines.next();
    const v = r.done ? '' : String(r.value).trim();
    out[key] = v || def;
  }
  rl.close();
  write('\n');
  return out;
}

/**
 * @param {string[]} argv
 * @param {Opts} [opts]
 * @returns {Promise<number>}
 */
export async function main(argv, opts = {}) {
  const env = opts.env ?? process.env;
  const out = opts.out ?? ((s) => process.stdout.write(s));
  const err = opts.err ?? ((s) => process.stderr.write(s));
  let parsed;
  try {
    parsed = parseArgs(argv);
  } catch (e) {
    err(`product-md: ${/** @type {Error} */ (e).message}\n`);
    return 2;
  }
  const { pos, flags } = parsed;
  if (flags.version) {
    out(`${VERSION}\n`);
    return 0;
  }
  const cmd = pos[0];
  if (!cmd || flags.help || cmd === 'help') {
    out(`${HELP}\n`);
    return cmd || flags.help ? 0 : 2;
  }
  const cwd = opts.cwd ?? process.cwd();
  const color = opts.color ?? (!flags['no-color'] && !env.NO_COLOR && !!process.stdout.isTTY);
  try {
    const config = loadConfig(cwd, flags.config);
    const dirArg = typeof flags.dir === 'string' ? flags.dir : typeof config.dir === 'string' ? config.dir : 'product';
    const date = typeof flags.today === 'string' ? flags.today : today(env);
    if (!isIsoDate(date)) throw new Error('--today must be YYYY-MM-DD');
    const ropts = { today: date, staleDays: Number(config.staleDays) || 120, rules: config.rules && typeof config.rules === 'object' ? config.rules : undefined };
    const ctxAt = (/** @type {string} */ root) => loadContext(root, relative(root, confined(root, dirArg)) || '.');
    const write = (/** @type {string} */ file, /** @type {string} */ content) => {
      const p = resolve(cwd, file);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, content);
    };

    switch (cmd) {
      case 'init': {
        const dir = confined(cwd, dirArg);
        const given = { name: typeof flags.name === 'string' ? flags.name : '', oneLiner: typeof flags['one-liner'] === 'string' ? flags['one-liner'] : '', stage: typeof flags.stage === 'string' ? flags.stage : '', owner: typeof flags.owner === 'string' ? flags.owner : '', personas: list(flags.personas ?? flags.persona) };
        let a = defaults(basename(cwd), date, given);
        if (!flags.yes) {
          const input = opts.input ?? process.stdin;
          const r = await ask(input, err, [
            { key: 'name', q: 'Product name', def: a.name },
            { key: 'oneLiner', q: 'What it does and for whom, in one sentence', def: given.oneLiner },
            { key: 'stage', q: `Stage (${STAGES.join(', ')})`, def: a.stage },
            { key: 'owner', q: 'Owner role (not a person)', def: a.owner },
            { key: 'personas', q: 'Persona ids, comma separated', def: a.personas.join(', ') },
          ]);
          a = defaults(basename(cwd), date, { name: r.name, oneLiner: r.oneLiner, stage: r.stage, owner: r.owner, personas: list(r.personas) });
        }
        const only = list(flags.only);
        for (const o of only) if (!PARTS.includes(o)) throw new Error(`--only takes ${PARTS.join(', ')}`);
        const res = writeScaffold(dir, templates(a, { only }), { force: !!flags.force, dryRun: !!flags['dry-run'] });
        const rel = relative(cwd, dir) || '.';
        for (const f of res.written) out(`${flags['dry-run'] ? 'would write' : 'wrote'}  ${rel}/${f}\n`);
        for (const f of res.kept) out(`kept   ${rel}/${f} (exists; --force to overwrite)\n`);
        out(`\nNext: fill in the TODO lines, then run product-md validate.\n`);
        return 0;
      }
      case 'validate':
      case 'lint': {
        const ctx = ctxAt(cwd);
        const rep = buildReport(ctx, ropts);
        const fmt = typeof flags.format === 'string' ? flags.format : 'terminal';
        let text;
        if (fmt === 'json') text = JSON.stringify(toJson(rep), null, 2) + '\n';
        else if (fmt === 'md') text = toMarkdown(rep);
        else if (fmt === 'sarif') text = JSON.stringify(toSarif(rep.validation), null, 2) + '\n';
        else if (fmt === 'terminal') text = validateTerminal(rep, { color });
        else throw new Error(`unknown --format ${fmt}`);
        if (typeof flags.out === 'string') write(flags.out, text);
        else out(text);
        if (flags.llm) {
          if (flags['dry-run']) out(`\n--llm --dry-run: this is exactly what would be sent:\n\n${promptFor(ctx, rep.validation)}\n`);
          else {
            const r = await llmReview(ctx, rep.validation, { env, fetchImpl: opts.fetchImpl, log: (s) => err(`${s}\n`) });
            if (r.suggestions.length) out(`\nSuggestions (unverified, ${r.provider}; the score above does not use them):\n${r.suggestions.map((x) => `  - ${x}`).join('\n')}\n`);
          }
        }
        const failUnder = typeof flags['fail-under'] === 'string' ? Number(flags['fail-under']) : null;
        const maxW = typeof flags['max-warnings'] === 'string' ? Number(flags['max-warnings']) : null;
        if (rep.validation.errors) return 1;
        if (failUnder !== null && rep.score.score < failUnder) return 1;
        if (maxW !== null && rep.validation.warnings > maxW) return 1;
        return 0;
      }
      case 'report':
      case 'demo': {
        const ctx = cmd === 'demo' ? loadContext(DEMO_ROOT, 'product') : ctxAt(cwd);
        const rep = buildReport(ctx, cmd === 'demo' ? { today: typeof flags.today === 'string' ? date : '2026-12-05' } : ropts);
        if (cmd === 'demo') {
          out(toTerminal(rep, { color }));
          if (typeof flags.out === 'string') {
            const d = resolve(cwd, flags.out);
            mkdirSync(d, { recursive: true });
            writeFileSync(join(d, 'report.html'), toHtml(rep));
            writeFileSync(join(d, 'card.svg'), toSvg(rep));
            writeFileSync(join(d, 'report.json'), JSON.stringify(toJson(rep), null, 2) + '\n');
            out(`\nWrote report.html, card.svg and report.json to ${relative(cwd, d) || '.'}/\n`);
          } else out(`\nDemo of examples/parcelpoint (bundled). Add --out DIR for the HTML report and share card.\n`);
          return 0;
        }
        const fmt = typeof flags.format === 'string' ? flags.format : typeof flags.out === 'string' && flags.out.endsWith('.html') ? 'html' : 'terminal';
        let text;
        if (fmt === 'html') text = toHtml(rep);
        else if (fmt === 'md') text = toMarkdown(rep);
        else if (fmt === 'json') text = JSON.stringify(toJson(rep), null, 2) + '\n';
        else if (fmt === 'terminal') text = toTerminal(rep, { color, verbose: !!flags.verbose });
        else throw new Error(`unknown --format ${fmt}`);
        if (typeof flags.out === 'string') {
          write(flags.out, text);
          err(`wrote ${flags.out}\n`);
        } else out(text);
        if (typeof flags.card === 'string') {
          write(flags.card, toSvg(rep));
          err(`wrote ${flags.card}\n`);
        }
        if (flags.badge) out(`Badge: ${badge(rep).markdown}\n`);
        return 0;
      }
      case 'context': {
        const ctx = ctxAt(cwd);
        if (!ctx.found) throw new Error(`no ${dirArg}/ folder here; run product-md init`);
        const b = contextBundle(ctx, { maxChars: typeof flags['max-chars'] === 'string' ? Number(flags['max-chars']) : undefined, include: list(flags.include).length ? list(flags.include) : undefined });
        out(b.text);
        err(`${b.chars} characters, about ${b.tokens} tokens${b.truncated ? ' (trimmed)' : ''}\n`);
        return 0;
      }
      case 'get': {
        const ctx = ctxAt(cwd);
        const what = pos[1];
        if (what === 'product') {
          if (!ctx.product.exists) throw new Error('no product.md');
          out(ctx.product.text);
        } else if (what === 'persona') {
          const p = findPersona(ctx, pos[2] ?? '');
          if (!p) throw new Error(`no persona matches "${pos[2] ?? ''}"`);
          out(`${personaText(p)}\n`);
        } else if (what === 'strategy') out(`${strategyText(ctx) || 'No strategy.md.'}\n`);
        else if (what === 'metrics') out(`${metricsText(ctx) || 'No readable metrics.yaml.'}\n`);
        else throw new Error('get takes product, persona <id>, strategy or metrics');
        return 0;
      }
      case 'log-decision': {
        const ctx = ctxAt(cwd);
        if (!ctx.found) throw new Error(`no ${dirArg}/ folder here; run product-md init`);
        const r = logDecision(
          ctx,
          {
            title: pos.slice(1).join(' '),
            decision: typeof flags.decision === 'string' ? flags.decision : '',
            context: typeof flags.context === 'string' ? flags.context : '',
            consequences: typeof flags.consequences === 'string' ? flags.consequences : '',
            owner: typeof flags.owner === 'string' ? flags.owner : '',
            status: typeof flags.status === 'string' ? flags.status : 'accepted',
            date: typeof flags.date === 'string' ? flags.date : date,
            tags: list(flags.tags),
            supersedes: list(flags.supersedes).map(Number).filter((n) => Number.isInteger(n) && n > 0),
          },
          { dryRun: !!flags['dry-run'] },
        );
        out(`${r.written ? 'wrote' : 'would write'}  ${r.file}\n`);
        if (!r.written) out(`\n${r.content}`);
        return 0;
      }
      case 'schema': {
        const all = schemas();
        const kind = pos[1];
        if (typeof flags.out === 'string') {
          const d = resolve(cwd, flags.out);
          mkdirSync(d, { recursive: true });
          for (const [k, v] of Object.entries(all)) writeFileSync(join(d, `${k}.schema.json`), JSON.stringify(v, null, 2) + '\n');
          out(`wrote ${Object.keys(all).length} schemas to ${relative(cwd, d) || '.'}/\n`);
          return 0;
        }
        if (kind && !(kind in all)) throw new Error(`schema takes ${Object.keys(all).join(', ')}`);
        out(JSON.stringify(kind ? all[kind] : all, null, 2) + '\n');
        return 0;
      }
      case 'mcp':
        await serve({ cwd });
        return 0;
      default:
        err(`product-md: unknown command "${cmd}". Run product-md --help.\n`);
        return 2;
    }
  } catch (e) {
    err(`product-md: ${/** @type {Error} */ (e).message}\n`);
    return 2;
  }
}
