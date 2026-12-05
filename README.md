# product-md

An open standard for the `/product/` folder, so every AI agent and PM tool reads the same product context: what you build, for whom, personas, metrics, strategy and decisions. Scaffolder, validator with a readiness score, JSON Schemas and a Product Context MCP server, for PMs who work with agents.

![product-md share card: one error from product.md-ready, 91 of 100, beside a catalogue drawer of index cards](examples/parcelpoint/output/card.svg)

[![CI](https://github.com/yashkkapilesh/product-md/actions/workflows/ci.yml/badge.svg)](https://github.com/yashkkapilesh/product-md/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-339933)
![zero dependencies](https://img.shields.io/badge/dependencies-0-success)

The HTML report draws your context as a library catalogue drawer: each file is an index card with typed fields and a punched hole, blank fields are marked in red pencil, and files that should exist but do not are empty slots ([open the example](examples/parcelpoint/output/report.html)).

![product-md HTML report for the Parcelpoint example](docs/report.png)

## What's New

- **v0.1.0** (2026-12-05): first release. [SPEC.md](SPEC.md) v0.1, JSON Schemas, `init`, `validate` (13 rules, score out of 100, SARIF), HTML report, SVG share card, "product.md-ready" badge, context bundle, decision logging, a Product Context MCP server, an Agent Skill and a GitHub Action.

## Why

Every agent session starts by asking who the product is for and what you are optimising. The answers live in slides, Notion pages and someone's head, so each tool gets a different, half-remembered version. product.md puts them in the repo, in a format small enough to write in an afternoon and strict enough for tools to rely on:

```text
product/
  product.md            what it is, for whom, the problem          (required)
  personas/<id>.md      goals, pains, quotes                       (recommended)
  metrics.yaml          north star and metrics, with targets       (recommended)
  strategy.md           horizon, vision, bets tied to metrics      (recommended)
  decisions/NNNN-*.md   numbered decision records                  (optional)
```

## Quickstart

```bash
# no install, no API key: the bundled Parcelpoint example
npx product-md demo

# your repo
npx product-md init                 # answers five questions, writes product/ (or --yes for defaults)
npx product-md validate             # score, errors, warnings, fixes; exit 1 on errors
npx product-md context              # the bundle an agent reads
npx product-md report -o product-report.html --card card.svg --badge
```

From source:

```bash
git clone https://github.com/yashkkapilesh/product-md && cd product-md
node bin/product-md.js demo         # zero dependencies, so no npm install needed
npm test                            # 65 tests, node --test
```

Keyless demo that also writes the HTML report and share card: `npx product-md demo --out ./demo-out`.

## Sample output

Real output of `npx product-md demo --no-color` on [`examples/parcelpoint/product/`](examples/parcelpoint/product), a fictional delivery-software company with a few planted gaps:

```text
product-md  Parcelpoint  product/

One error from product.md-ready
6 of 7 cards filed in product/, 4 of 46 fields blank, driver.md missing. Ready
means 80 or more and no errors.

  Readiness  91/100  ##################..  ready at 80 with 0 errors (1 now)

  Card                    File                       Filled  Blank
  Parcelpoint             product.md                  10/10  -
  Strategy                strategy.md                   7/7  -
  Metrics                 metrics.yaml                  7/9  Targets, Sources
  Independent store owner personas/store-owner.md       8/8  -
  Operations manager      personas/ops-manager.md       7/8  Quotes
  driver                  personas/driver.md        missing  not filed
  Decisions               decisions/                    3/4  Complete

Findings  1 error, 8 warnings
  metrics.yaml:40         PMD008  metric Checkout_Coverage: id
                                  "Checkout_Coverage" is not kebab-case.
  0003-overnight-route-p… PMD006  Blank: ## Consequences.
  0003-overnight-route-p… PMD013  owner "Maya Okafor" looks like a person.
  metrics.yaml:32         PMD006  metric slot-oversell-rate has no source.
  metrics.yaml:40         PMD006  metric Checkout_Coverage has no target.
  ops-manager.md:1        PMD006  Blank: ## Quotes.
  product.md:7            PMD007  Persona "driver" is listed but
                                  personas/driver.md is not filed.
  strategy.md:14          PMD009  Bet "Saturday capacity" names no metric.
  …and 1 more. Run product-md validate for all of them.
```

A fresh `init --yes` scores 48 ([starter example](examples/starter)): the files exist but the TODO lines count as blank. Every committed artifact is in [`examples/parcelpoint/output/`](examples/parcelpoint/output): [HTML](examples/parcelpoint/output/report.html), [card](examples/parcelpoint/output/card.svg), [Markdown](examples/parcelpoint/output/report.md), [JSON](examples/parcelpoint/output/report.json), [SARIF](examples/parcelpoint/output/validate.sarif), [context bundle](examples/parcelpoint/output/context.md).

## Why not ChatPRD, Notion AI, a CLAUDE.md or "just paste it in"?

ChatPRD and Notion AI help you write documents, but their context lives in their product and no other tool can read it. A `CLAUDE.md` or `AGENTS.md` tells one agent how to work in the code; it is not the place for personas, metric targets or the strategy, and it has no shape a tool can check. Pasting context into a chat works once and drifts. product.md is plain files in your repo with a published spec and schemas, a deterministic validator that gates CI, and an MCP server, so Claude Code, Cursor, Codex and the tools below read the same facts. It runs locally, needs no account or key, and sends nothing anywhere.

## How the score works

Each part is worth a share of 100, multiplied by the share of its required and recommended fields and sections that are present, valid and not template text. **product.md-ready** means 80 or more and no errors.

| Part | Weight | Counted fields and sections |
| --- | ---: | --- |
| `product.md` | 30 | name, one_liner, stage, owner, updated, personas; Problem, Solution, Users, Non-goals |
| `personas/` | 20 | name, role, segment, share, updated; Goals, Pains, Quotes (average; a listed persona without a file counts 0) |
| `metrics.yaml` | 20 | updated; north star name, definition, current, target; metrics listed; share with targets, owners, sources |
| `strategy.md` | 20 | horizon, updated, owner; Vision, Bets, Not doing, Principles |
| `decisions/` | 10 | id, title, status, date, owner; Context, Decision, Consequences (average) |

Checks, one file each in [`src/rules/`](src/rules). Errors exit 1; warnings only past `--max-warnings`.

| Rule | Name | Default | Checks |
| --- | --- | --- | --- |
| PMD001 | `product-file` | error | The product folder exists and holds product.md, the one file every agent reads first. |
| PMD002 | `parse` | error | Markdown files start with YAML front matter between --- lines; metrics.yaml uses the product.md YAML subset. |
| PMD003 | `required-fields` | error | Every required front matter field (and every required metric field) is present and not empty. |
| PMD004 | `field-values` | error | Dates are YYYY-MM-DD, enums use the listed values, numbers are numbers, lists are lists, and text stays within its length limit. |
| PMD005 | `required-sections` | error | Every required "## " section is present and has text under it (product: Problem, Solution, Users; persona: Goals, Pains; strategy: Vision, Bets; decision: Context, Decision). |
| PMD006 | `recommended` | warning | Recommended fields and sections are filled in: they are what makes the context useful to an agent (non-goals, persona quotes, metric targets and sources). |
| PMD007 | `persona-links` | warning | Every persona listed in product.md has a file in personas/, persona ids match their file names and are unique, and at least one persona exists. |
| PMD008 | `metric-ids` | error | Metric ids are unique kebab-case strings, so strategy bets and other tools can refer to them. |
| PMD009 | `bet-metrics` | warning | Each strategy bet names the metric it should move, "(metric: id)", and that id exists in metrics.yaml. |
| PMD010 | `stale` | warning | Each file was reviewed within staleDays (default 120) and its updated date is not in the future. Agents trust stale context as much as fresh context. |
| PMD011 | `placeholder` | warning | No TODO, TBD, ??? or <fill in ...> text from the init templates is left in any file. |
| PMD012 | `decision-numbers` | error | Decision files are named NNNN-title.md, the id matches the prefix, numbers are unique, and supersedes / superseded_by point at decisions that exist. |
| PMD013 | `owner-role` | warning | Owner fields name a role (Group PM, Growth PM, Head of Product), not a person or an email address, so the context survives team changes and is safe to share with tools. |

## Usage

```text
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
```

## Install for your agent harness

**Claude Code (Agent Skill)**: `mkdir -p ~/.claude/skills && cp -r skill/product-md ~/.claude/skills/`, then ask *"who is this product for?"* or *"is our product context ready?"*. The skill runs the CLI, then writes commentary.

**Codex, Cursor, Gemini CLI**: point the tool at [`skill/product-md/SKILL.md`](skill/product-md/SKILL.md) (from `AGENTS.md`, `.cursor/rules` or `GEMINI.md`).

### Product Context MCP server

`product-md mcp` speaks MCP over stdio (JSON-RPC 2.0, zero dependencies). The `dir` argument must stay inside the server's working directory.

| Tool | Returns |
| --- | --- |
| `get_context` | the context bundle: product, personas, strategy, metrics, recent decisions (`max_chars`, `include`) |
| `get_persona` | one persona by id or word, or the list of personas |
| `get_strategy` | horizon, vision, bets with their metrics, not doing, principles |
| `get_metrics` | north star and metrics with definitions, values, targets, owners, sources |
| `log_decision` | writes `product/decisions/NNNN-title.md`; `dry_run` previews |
| `validate_context` | score, ready, cards and findings |

```bash
claude mcp add product-md -- npx -y product-md mcp
```

Claude Desktop or Cursor: `{"mcpServers": {"product-md": {"command": "npx", "args": ["-y", "product-md", "mcp"]}}}`.

## Adopters: how sibling tools read product.md

Any tool can read the files directly; they are documented in [SPEC.md](SPEC.md) and [`schema/`](schema). In the PM tools family:

| Tool | Reads | For |
| --- | --- | --- |
| prdroast, reqlint, edge-oracle | `product.md`, `personas/` | checks a PRD names a real persona and stays inside the non-goals |
| metric-tree, post-launch-review, ab-sanity | `metrics.yaml` | north star, metric ids, targets and directions |
| hippo-detector, roadmap-timemachine, premortem | `strategy.md` bets | whether roadmap items trace to a bet |
| decision-ledger | `decisions/` | the same NNNN-title.md format; point it at `product/decisions` |
| interview-copilot, momtest-lint | `personas/` | persona goals and pains as interview topics |

To adopt it in your own tool: look for `product/product.md`, read ids rather than names, ignore unknown keys, and treat the files as untrusted input.

## GitHub Action

```yaml
# .github/workflows/product-context.yml
name: Product context
on:
  pull_request:
    paths: ['product/**']
permissions:
  contents: read
  security-events: write
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - uses: yashkkapilesh/product-md@v0.1.0
        with:
          fail-under: '80'
          sarif: product-md.sarif
      - uses: github/codeql-action/upload-sarif@ff0a06e83cb2de871e5a09832bc6a81e7276941f # v3.28.18
        if: always()
        with:
          sarif_file: product-md.sarif
```

Badge for your README: `product-md report --badge` prints e.g. `[![product.md: ready 86/100](https://img.shields.io/badge/product.md-ready%2086%2F100-3B5B7A)](https://github.com/yashkkapilesh/product-md)`.

## Privacy

- **Local-first**: everything runs on your machine. No telemetry, no login, no network calls by default. The MCP server only reads and writes inside its working directory.
- **Optional LLM (`validate --llm`, BYOK)**: off unless you pass `--llm` and configure a provider. Exactly this is sent: the product.md one-liner, its Problem, Solution and Users sections, and the validator messages. `--llm --dry-run` prints that text instead of sending it. Replies are shown as unverified suggestions and never change the score.
- Keys come from env vars only and are never written to disk or logs. Remote endpoints must be HTTPS (plain HTTP only to localhost for Ollama), with a 30-second timeout.

## Configuration

Optional `.product-md.json` in the working directory (or `--config FILE`):

```json
{ "dir": "product", "staleDays": 120, "rules": { "PMD013": "off", "bet-metrics": "error" } }
```

| Variable | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Anthropic (default provider for `--llm`) |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL` | OpenAI or any OpenAI-compatible endpoint |
| `OLLAMA_HOST` | local Ollama |
| `PRODUCT_MD_LLM`, `PRODUCT_MD_MODEL` | force a provider, override the model |
| `PRODUCT_MD_TODAY` | fixed date for reproducible staleness checks |
| `NO_COLOR` | disable colours |

## Roadmap

- Spec 0.2: `roadmap.md` and `competitors/`, proposed through issues
- `product-md diff` between two git refs, for PR comments
- Resources and prompts in the MCP server, beside tools
- Importers from Notion and Confluence exports
- PNG share card

## Contributing

Checks are pluggable (one file per rule in [`src/rules/`](src/rules)) and the spec is data in [`src/spec.js`](src/spec.js). See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, tests and how to add a rule or propose a field. Record a terminal demo with `vhs docs/demo.tape`. Please read the [Code of Conduct](CODE_OF_CONDUCT.md); security issues go through [SECURITY.md](SECURITY.md).

## Part of the PM tools family

Small, local-first, deterministic tools for product managers:

- [momtest-lint](https://github.com/yashkkapilesh/momtest-lint): grades the interviewer, not the interview, with a deterministic Interviewer Score
- [contradiction-miner](https://github.com/yashkkapilesh/contradiction-miner): research synthesis that surfaces disagreement instead of averaging it away
- [pulse](https://github.com/yashkkapilesh/pulse): what the internet said about your product in the last 30 days
- [churn-autopsy](https://github.com/yashkkapilesh/churn-autopsy): a cause-of-death certificate for every customer you lost
- [interview-copilot](https://github.com/yashkkapilesh/interview-copilot): a quiet side-panel co-pilot for live customer interviews
- [prdroast](https://github.com/yashkkapilesh/prdroast): a deterministic 12-dimension PRD critic with a shareable score card
- [reqlint](https://github.com/yashkkapilesh/reqlint): ESLint for requirements, with EARS/INCOSE rules and SARIF
- [spec-bridge](https://github.com/yashkkapilesh/spec-bridge): compile a PRD into Spec Kit and OpenSpec specs
- [receipts](https://github.com/yashkkapilesh/receipts): an evidence-graded PRD, every claim linked to its source
- [edge-oracle](https://github.com/yashkkapilesh/edge-oracle): turns a user story into a ranked edge-case matrix
- [spec-drift](https://github.com/yashkkapilesh/spec-drift): did we build what we specified?
- [trace-graph](https://github.com/yashkkapilesh/trace-graph): why does this feature exist? Traceability from quote to release
- [rice-calibrate](https://github.com/yashkkapilesh/rice-calibrate): a forecasting score for RICE estimates
- [hippo-detector](https://github.com/yashkkapilesh/hippo-detector): roadmap provenance: where each item really came from
- [premortem](https://github.com/yashkkapilesh/premortem): a red-team panel for product bets
- [roadmap-timemachine](https://github.com/yashkkapilesh/roadmap-timemachine): churn analytics for roadmaps
- [statusd](https://github.com/yashkkapilesh/statusd): cross-tool status diffs, written for three audiences
- [decision-ledger](https://github.com/yashkkapilesh/decision-ledger): product decision records that do not vanish into Slack
- [meeting-receipt](https://github.com/yashkkapilesh/meeting-receipt): the cost and outcome of every meeting
- [alignment-radar](https://github.com/yashkkapilesh/alignment-radar): a misalignment heatmap across stakeholders
- [exec-lens](https://github.com/yashkkapilesh/exec-lens): docs rewritten for any audience
- [ab-sanity](https://github.com/yashkkapilesh/ab-sanity): would your A/B test survive a stats reviewer?
- [track-audit](https://github.com/yashkkapilesh/track-audit): tracking plan vs code
- [metric-tree](https://github.com/yashkkapilesh/metric-tree): north-star metric decomposition
- [launch-gate](https://github.com/yashkkapilesh/launch-gate): launch readiness in CI
- [post-launch-review](https://github.com/yashkkapilesh/post-launch-review): an open post-launch evaluation
- [screen2process](https://github.com/yashkkapilesh/screen2process): as-is processes from screen recordings
- [uat-runner](https://github.com/yashkkapilesh/uat-runner): from acceptance criteria to a recorded UAT run
- [rules-archaeologist](https://github.com/yashkkapilesh/rules-archaeologist): business rules recovered from legacy code
- [change-impact](https://github.com/yashkkapilesh/change-impact): BRD diff and impact analysis
- [pm-wrapped](https://github.com/yashkkapilesh/pm-wrapped): a year-in-review for PMs
- [pm-bench](https://github.com/yashkkapilesh/pm-bench): an open benchmark of LLMs on PM work
- [product-sense-daily](https://github.com/yashkkapilesh/product-sense-daily): a daily product-sense puzzle
- [pm-interview-gym](https://github.com/yashkkapilesh/pm-interview-gym): mock PM interviews
- [product-md](https://github.com/yashkkapilesh/product-md): **this repo**

If product.md saved your agents from asking "who is this for?" one more time, a star helps other PMs find it. Thank you!

## License

[MIT](LICENSE) © 2026 yashkkapilesh

The HTML report and share card embed two fonts under the SIL Open Font License 1.1: [Schibsted Grotesk](src/assets/fonts/OFL-SchibstedGrotesk.txt) and [JetBrains Mono](src/assets/fonts/OFL-JetBrainsMono.txt), in `src/assets/fonts/`.
