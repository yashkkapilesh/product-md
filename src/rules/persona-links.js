import { personaId } from '../load.js';

/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD007',
  name: 'persona-links',
  severity: 'warning',
  title: 'Persona link broken',
  description: 'Every persona listed in product.md has a file in personas/, persona ids match their file names and are unique, and at least one persona exists.',
  check(ctx) {
    /** @type {import('./helpers.js').RawFinding[]} */ const out = [];
    if (!ctx.found) return out;
    const ids = ctx.personas.map(personaId);
    for (const p of ctx.personas) {
      const fileId = p.file.split('/').pop()?.replace(/\.md$/i, '');
      if (typeof p.data.id === 'string' && p.data.id && p.data.id !== fileId) out.push({ file: p.file, line: p.keyLines.id ?? 1, message: `Persona id "${p.data.id}" does not match the file name ${fileId}.md.`, fix: `Rename the file to ${p.data.id}.md or change the id.` });
    }
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    for (const d of new Set(dup)) out.push({ file: `${ctx.rel}/personas`, line: 1, message: `Two personas use the id "${d}".`, fix: 'Give each persona a unique id.' });
    const listed = Array.isArray(ctx.product.data.personas) ? ctx.product.data.personas.map(String) : [];
    for (const id of listed) if (!ids.includes(id)) out.push({ file: ctx.product.file, line: ctx.product.keyLines.personas ?? 1, message: `Persona "${id}" is listed but personas/${id}.md is not filed.`, fix: `Run product-md init --only personas --persona ${id}, or remove it from the list.` });
    if (!ctx.personas.length && !listed.length) out.push({ file: `${ctx.rel}/personas`, line: 1, message: 'No personas filed.', fix: 'Add personas/<id>.md for each persona you build for.' });
    return out;
  },
};
