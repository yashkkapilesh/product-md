/** @type {import('./helpers.js').Rule} */
export default {
  id: 'PMD001',
  name: 'product-file',
  severity: 'error',
  title: 'No product.md',
  description: 'The product folder exists and holds product.md, the one file every agent reads first.',
  check(ctx) {
    if (!ctx.found) return [{ file: ctx.rel, line: 1, message: `There is no ${ctx.rel}/ folder.`, fix: 'Run product-md init to scaffold it.' }];
    if (!ctx.product.exists) return [{ file: ctx.product.file, line: 1, message: 'product.md is missing.', fix: 'Run product-md init --only product, or create it from SPEC.md.' }];
    return [];
  },
};
