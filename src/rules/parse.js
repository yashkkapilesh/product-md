/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD002',
  name: 'parse',
  severity: 'error',
  title: 'File cannot be read',
  description: 'Markdown files start with YAML front matter between --- lines; metrics.yaml uses the product.md YAML subset.',
  check(ctx) {
    const docs = [ctx.product, ...ctx.personas, ctx.strategy, ctx.metrics, ...ctx.decisions].filter((d) => d.exists && d.error);
    return docs.map((d) => ({
      file: d.file,
      line: d.errorLine || 1,
      message: `${d.file.split('/').pop()}: ${d.error}.`,
      fix: d.kind === 'metrics' ? 'Use indented "key: value" maps and "- " lists only (see SPEC.md, metrics.yaml).' : 'Start the file with --- , one "key: value" per line, then --- .',
    }));
  },
};
