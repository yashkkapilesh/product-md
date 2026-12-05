// Optional, opt-in LLM review (BYOK). Never runs unless --llm is passed.
// Sends ONLY: the product.md one-liner, its Problem, Solution and Users sections, and the list of
// validation messages. The reply is printed as labelled, unverified suggestions. The score, the
// findings and the files never depend on it.

/**
 * @typedef {object} Provider
 * @property {'anthropic'|'openai'|'ollama'} name
 * @property {string} model
 * @property {string} url
 * @property {Record<string,string>} headers
 */

const DEFAULT_MODELS = { anthropic: 'claude-sonnet-5-5', openai: 'gpt-4o-mini', ollama: 'llama3.1' };

/**
 * Pick a provider from environment variables. Keys are never logged or written.
 * @param {Record<string, string|undefined>} env
 * @returns {Provider|null}
 */
export function detectProvider(env = process.env) {
  const pick = (env.PRODUCT_MD_LLM || '').toLowerCase();
  const model = env.PRODUCT_MD_MODEL;
  if ((pick === 'anthropic' || !pick) && env.ANTHROPIC_API_KEY) {
    return {
      name: 'anthropic',
      model: model || DEFAULT_MODELS.anthropic,
      url: 'https://api.anthropic.com/v1/messages',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    };
  }
  if ((pick === 'openai' || !pick) && env.OPENAI_API_KEY) {
    const base = (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    assertSafeUrl(base);
    return { name: 'openai', model: model || DEFAULT_MODELS.openai, url: `${base}/chat/completions`, headers: { 'content-type': 'application/json', authorization: `Bearer ${env.OPENAI_API_KEY}` } };
  }
  if ((pick === 'ollama' || !pick) && env.OLLAMA_HOST) {
    const host = (/^https?:\/\//.test(env.OLLAMA_HOST) ? env.OLLAMA_HOST : `http://${env.OLLAMA_HOST}`).replace(/\/+$/, '');
    assertSafeUrl(host);
    return { name: 'ollama', model: model || DEFAULT_MODELS.ollama, url: `${host}/api/chat`, headers: { 'content-type': 'application/json' } };
  }
  return null;
}

/**
 * Remote providers must use HTTPS; plain HTTP is only allowed for localhost.
 * @param {string} url
 */
export function assertSafeUrl(url) {
  const u = new URL(url);
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw new Error(`Refusing non-HTTPS LLM endpoint: ${u.origin}`);
}

const SYSTEM = [
  'You review the product context file (product.md) a product team keeps for its AI agents.',
  'Suggest at most three concrete edits that would make the context more useful to an agent: sharper problem, clearer users, measurable outcomes.',
  'Do not invent facts, numbers, customers or names. Quote the words you would change.',
  'Reply with JSON only: {"suggestions": ["...", "..."]}',
].join(' ');

/**
 * Exactly the text sent (also printed by --llm --dry-run).
 * @param {import('./load.js').Context} ctx
 * @param {import('./validate.js').Validation} v
 */
export function promptFor(ctx, v) {
  const p = ctx.product;
  const sec = (/** @type {string} */ h) => p.sections.find((s) => s.heading.toLowerCase() === h.toLowerCase())?.text.slice(0, 2000) ?? '(missing)';
  return [
    `One-liner: ${String(p.data.one_liner ?? '(missing)').slice(0, 300)}`,
    `Problem:\n${sec('Problem')}`,
    `Solution:\n${sec('Solution')}`,
    `Users:\n${sec('Users')}`,
    `Validator messages:\n${v.findings.slice(0, 30).map((f) => `- ${f.message}`).join('\n') || '- none'}`,
  ].join('\n\n');
}

/**
 * @param {Provider} p
 * @param {string} user
 * @param {typeof fetch} fetchImpl
 * @returns {Promise<string>}
 */
async function call(p, user, fetchImpl) {
  /** @type {any} */ let body;
  if (p.name === 'anthropic') body = { model: p.model, max_tokens: 600, temperature: 0, system: SYSTEM, messages: [{ role: 'user', content: user }] };
  else if (p.name === 'openai') body = { model: p.model, temperature: 0, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] };
  else body = { model: p.model, stream: false, format: 'json', options: { temperature: 0 }, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] };
  const res = await fetchImpl(p.url, { method: 'POST', headers: p.headers, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${p.name} HTTP ${res.status}`);
  const data = /** @type {any} */ (await res.json());
  if (p.name === 'anthropic') return String(data?.content?.[0]?.text ?? '');
  if (p.name === 'openai') return String(data?.choices?.[0]?.message?.content ?? '');
  return String(data?.message?.content ?? '');
}

/**
 * Validate a model reply. Returns null when unusable.
 * @param {string} raw
 * @returns {string[]|null}
 */
export function parseReply(raw) {
  const m = /\{[\s\S]*\}/.exec(raw);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    if (!Array.isArray(j.suggestions)) return null;
    const out = j.suggestions.filter((x) => typeof x === 'string').map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x && x.length <= 400).slice(0, 3);
    return out.length ? out : null;
  } catch {
    return null;
  }
}

/**
 * Ask the configured provider for suggestions.
 * @param {import('./load.js').Context} ctx
 * @param {import('./validate.js').Validation} v
 * @param {{env?: Record<string,string|undefined>, fetchImpl?: typeof fetch, log?: (s:string)=>void}} [o]
 * @returns {Promise<{provider: string|null, suggestions: string[]}>}
 */
export async function llmReview(ctx, v, o = {}) {
  const log = o.log ?? ((s) => process.stderr.write(s + '\n'));
  const provider = detectProvider(o.env ?? process.env);
  if (!provider) {
    log('product-md: --llm given but no provider configured (set ANTHROPIC_API_KEY, OPENAI_API_KEY or OLLAMA_HOST). Continuing without it.');
    return { provider: null, suggestions: [] };
  }
  log(`product-md: --llm sending to ${provider.name} (${provider.model}): the product.md one-liner, its Problem, Solution and Users sections, and the validator messages. Nothing else.`);
  try {
    const s = parseReply(await call(provider, promptFor(ctx, v), o.fetchImpl ?? fetch));
    if (!s) log('product-md: the model reply could not be used.');
    return { provider: provider.name, suggestions: s ?? [] };
  } catch (e) {
    log(`product-md: LLM call failed: ${/** @type {Error} */ (e).message}`);
    return { provider: provider.name, suggestions: [] };
  }
}
