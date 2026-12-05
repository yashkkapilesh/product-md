# Contributing to product-md

Thanks for helping product context become something every tool can read. Bug reports, new checks, spec
proposals and adopter integrations are all welcome.

## Dev setup

```bash
git clone https://github.com/yashkkapilesh/product-md && cd product-md
node --version            # >= 20
npm test                  # node --test, nothing to install
npm run lint              # syntax and safety checks (scripts/lint.js)
node bin/product-md.js demo
```

There are no runtime or dev dependencies. Please keep it that way.

## Project layout

| Path | What |
| --- | --- |
| `src/spec.js` | **the spec as data**: files, fields, sections, levels, weights |
| `src/load.js`, `src/frontmatter.js`, `src/yaml.js` | loading and safe parsing |
| `src/rules/*.js` | **one validation rule per file** |
| `src/score.js` | index cards and the readiness score |
| `src/context.js` | the context bundle, lookups and `log_decision` |
| `src/init.js` | scaffold templates |
| `src/schema.js` | JSON Schemas generated from `spec.js` |
| `src/render/` | terminal, Markdown, JSON, SARIF, HTML, SVG card, badge |
| `src/mcp.js` | Product Context MCP server |
| `examples/` | Parcelpoint and starter examples with **committed generated output** |

## Adding a validation rule

1. Create `src/rules/my-rule.js` exporting `{ id: 'PMD014', name, severity, title, description, check(ctx, o) }`.
   `check` returns `{ file, line, message, fix }` objects; write messages in plain words and say how to fix.
2. Register it in `src/rules/index.js`.
3. Add a passing and a failing case to `test/validate.test.js`.
4. Run `npm run examples` and commit the regenerated outputs, then add the rule to the README table.

## Changing the spec

Edit `src/spec.js`, update the prose in `SPEC.md` (a test checks every field and section is documented), run
`npm run examples` to regenerate `schema/`, and note it in `CHANGELOG.md`. Minor versions only add optional
fields.

## Recording the demo

`vhs docs/demo.tape` ([vhs](https://github.com/charmbracelet/vhs)) writes `docs/demo.gif`.

## Pull requests

Small and focused, with tests. `npm run check` must pass. Be kind: see the [Code of Conduct](CODE_OF_CONDUCT.md).
