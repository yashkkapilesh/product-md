---
name: product-md
description: Read, create and check the product context folder (product/product.md, personas, metrics.yaml, strategy.md, decisions) defined by the product.md spec. Use when someone says "set up product.md", "scaffold our product context", "who is this product for", "what are our personas / metrics / bets", "is our product context ready", "validate product.md", "log this product decision", or before writing a PRD, spec, user story or roadmap for a repo that has a product/ folder.
---

# product-md: product context for agents

product-md is a deterministic CLI and MCP server. Run it first, then add your judgement. Never invent
personas, metrics, numbers or decisions that the files do not contain.

## 1. Run the CLI (deterministic)

```bash
npx -y product-md context                     # read this before writing anything about the product
npx -y product-md get persona store-owner     # one persona; also: get strategy | get metrics | get product
npx -y product-md validate                    # readiness score, errors and warnings with fixes (exit 1 on errors)
npx -y product-md init                        # scaffold product/ (ask the user; --yes for defaults)
npx -y product-md log-decision "Title" --decision "..." --owner PM --dry-run
npx -y product-md report -o product-report.html --card card.svg --badge
```

- If the repo has no `product/` folder, offer `init`, then help fill the TODO lines from what the user tells
  you. Do not fill them with guesses.
- Use ids, not names: `personas: [store-owner]`, `(metric: activation-rate)`.
- Run `log-decision --dry-run` first and write only after the user agrees.
- Use `--llm` only if the user asks; it sends the product.md one-liner, Problem, Solution, Users and the
  validator messages to their configured provider.
- MCP is available: `product-md mcp` exposes `get_context`, `get_persona`, `get_strategy`, `get_metrics`,
  `log_decision` and `validate_context`.

## 2. Write commentary (your judgement)

1. When answering a product question, cite the file (`product/strategy.md`, bet "Route quality").
2. For validation, lead with the score and whether it is ready, then the errors as a to-do list, then the
   warnings that matter most for agents (blank metric targets, missing personas, bets without metrics).
3. Flag context older than its `updated` date suggests is safe, but do not change dates yourself.

## Fallback (CLI unavailable)

Read `product/product.md`, `personas/*.md`, `metrics.yaml`, `strategy.md` and `decisions/` directly. The
required fields and sections are listed in SPEC.md in the product-md repository. Say that the score was not
computed.
