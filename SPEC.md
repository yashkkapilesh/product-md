# product.md specification, version 0.1

Status: draft, 2026-12-05. License: MIT. Machine-readable form: the JSON Schemas in [`schema/`](schema).

product.md is a convention for keeping product context in a repository, so that people, AI agents and tools
read the same facts about a product: what it is, for whom, the problem, the personas, the strategy, the
metrics and the decisions. It is plain Markdown and a small YAML file. No tool is required to read or write it.

The key words "must", "should" and "may" are used as in RFC 2119.

## 1. Layout

A repository that adopts product.md has a `product/` folder at its root (another path may be configured):

```text
product/
  product.md          required   what the product is, for whom, the problem
  personas/<id>.md    recommended one file per persona
  metrics.yaml        recommended north star and metrics
  strategy.md         recommended horizon, vision, bets, not doing
  decisions/NNNN-title.md  optional  numbered decision records
```

- Markdown files must start with YAML front matter between `---` lines, one `key: value` per line. Lists are
  written inline (`[a, b]`) or as `- item` lines.
- Body sections are `## ` headings. Matching is case-insensitive; the aliases listed below are accepted.
  Headings inside code fences do not count.
- Dates are `YYYY-MM-DD`. Owners are roles (PM, Head of Product), not people or email addresses.
- Files must be UTF-8 and should stay under 1 MB. Unknown keys and sections are allowed and must be preserved
  by tools that rewrite a file.

## 2. Files

### product.md

What the product is, for whom, and the problem it solves. The one file every agent reads first. File level: **required**. Weight in the readiness score: **30**.

Front matter:

| Field | Type | Level | Meaning | Example |
| --- | --- | --- | --- | --- |
| `name` | string, max 80 | required | Product name as customers know it. | `Parcelpoint` |
| `one_liner` | string, max 140 | required | What it does and for whom, in one plain sentence of at most 140 characters. | `Delivery slots and routing for independent grocers.` |
| `stage` | idea \| discovery \| build \| beta \| ga \| mature \| sunset | required | Lifecycle stage. | `beta` |
| `owner` | string, max 80 | required | Accountable role (PM, Head of Product), not a person, so the file survives team changes. | `Group PM` |
| `updated` | date | required | Last reviewed, YYYY-MM-DD. | `2026-11-20` |
| `personas` | list | recommended | Persona ids, each with a file in personas/<id>.md. | `[store-owner, ops-manager]` |
| `category` | string, max 80 | optional | Market category in plain words. | `Last-mile delivery software` |
| `links` | list | optional | Website, docs, dashboards. | `[https://example.com]` |
| `spec` | string | optional | product.md spec version this folder follows. | `0.1` |

Body sections:

| Section | Level | What goes there |
| --- | --- | --- |
| `## Problem` | required | The problem, who has it, and what it costs them today. |
| `## Solution` | required | What the product does about it. Also accepted: "What it does". |
| `## Users` | required | Who uses it and who buys it. Also accepted: "Customers", "Who it is for". |
| `## Non-goals` | recommended | What the product deliberately does not do. Also accepted: "Out of scope", "Non goals". |
| `## Glossary` | optional | Domain words agents should use correctly. |

### personas/<id>.md

One file per persona: who they are, what they are trying to get done and what gets in the way. File level: **recommended**. Weight in the readiness score: **20**.

Front matter:

| Field | Type | Level | Meaning | Example |
| --- | --- | --- | --- | --- |
| `id` | string, max 64 | required | kebab-case id, equal to the file name. | `store-owner` |
| `name` | string, max 80 | required | Persona name (an archetype, not a real customer). | `Independent store owner` |
| `role` | string, max 80 | required | Job title or role. | `Owner-operator` |
| `segment` | string, max 80 | recommended | Market or customer segment. | `1 to 3 stores` |
| `share` | number | recommended | Approximate share of users or revenue, in percent. | `55` |
| `updated` | date | recommended | Last reviewed, YYYY-MM-DD. | `2026-10-02` |

Body sections:

| Section | Level | What goes there |
| --- | --- | --- |
| `## Goals` | required | What they are trying to get done. Also accepted: "Jobs to be done", "Jobs". |
| `## Pains` | required | What gets in the way today. Also accepted: "Frustrations", "Pain points". |
| `## Quotes` | recommended | Real, anonymised quotes from research, with the source. Also accepted: "Evidence". |

### metrics.yaml

The north star and the metrics under it, with definitions, current values, targets and sources. File level: **recommended**. Weight in the readiness score: **20**.

Top level:

| Field | Type | Level | Meaning | Example |
| --- | --- | --- | --- | --- |
| `updated` | date | required | Last refreshed, YYYY-MM-DD. | `2026-11-30` |
| `north_star` | string | required | One metric object (same fields as a metric). | `(block)` |
| `metrics` | list | recommended | List of metric objects. | `(block)` |

Each metric (`north_star` and every item of `metrics`):

| Field | Type | Level | Meaning | Example |
| --- | --- | --- | --- | --- |
| `id` | string, max 64 | required | kebab-case id that strategy bets and other tools refer to. | `weekly-orders` |
| `name` | string, max 80 | required | Human name. | `Weekly delivered orders` |
| `definition` | string, max 400 | required | Exactly what is counted, so two people get the same number. | `Orders marked delivered, Monday to Sunday, all stores.` |
| `current` | number | recommended | Latest value. | `18400` |
| `target` | number | recommended | Target for the strategy horizon. | `30000` |
| `unit` | string, max 40 | recommended | Unit of current and target. | `orders/week` |
| `direction` | up \| down | optional | Whether up or down is good (default up). | `up` |
| `owner` | string, max 80 | recommended | Accountable role. | `Growth PM` |
| `source` | string, max 200 | recommended | Where the number comes from (dashboard, query, table). | `Looker: Orders weekly` |

### strategy.md

Where the product is going this horizon, the bets that get it there, and what it will not do. File level: **recommended**. Weight in the readiness score: **20**.

Front matter:

| Field | Type | Level | Meaning | Example |
| --- | --- | --- | --- | --- |
| `horizon` | string, max 40 | required | Period the strategy covers, e.g. 2027-H1. | `2027-H1` |
| `updated` | date | required | Last reviewed, YYYY-MM-DD. | `2026-11-28` |
| `owner` | string, max 80 | recommended | Accountable role. | `Head of Product` |

Body sections:

| Section | Level | What goes there |
| --- | --- | --- |
| `## Vision` | required | Where the product is going, in two or three sentences. |
| `## Bets` | required | A list of bets. Tie each to a metric id: "- **Bet**: why. (metric: id)". Also accepted: "Strategic bets", "Priorities". |
| `## Not doing` | recommended | What you are deliberately not doing this horizon. Also accepted: "Non-goals", "Not now". |
| `## Principles` | recommended | Tie-breakers for everyday trade-offs. |

### decisions/NNNN-title.md

Product decision records, one per file, numbered. Compatible with decision-ledger. File level: **optional**. Weight in the readiness score: **10**.

Front matter:

| Field | Type | Level | Meaning | Example |
| --- | --- | --- | --- | --- |
| `id` | integer | required | Decision number, equal to the NNNN file name prefix. | `7` |
| `title` | string, max 200 | required | The decision as a short statement. | `Charge per delivery, not per seat` |
| `status` | proposed \| accepted \| superseded \| deprecated \| rejected | required | Lifecycle status. | `accepted` |
| `date` | date | required | Date decided, YYYY-MM-DD. | `2026-09-14` |
| `owner` | string, max 80 | recommended | Accountable role. | `PM` |
| `supersedes` | list | optional | Numbers of decisions this one replaces. | `[3]` |
| `superseded_by` | list | optional | Numbers of decisions that replace this one. | `[9]` |
| `tags` | list | optional | Free tags. | `[pricing]` |

Body sections:

| Section | Level | What goes there |
| --- | --- | --- |
| `## Context` | required | What forced the decision. |
| `## Decision` | required | What was decided. |
| `## Consequences` | recommended | What changes and what cost was accepted. |

### Strategy bets

Each bet in `## Bets` is a list item and should name the metric it is meant to move:

```markdown
- **Self-serve onboarding**: a store goes live in a day without a call. (metric: activation-rate)
```

The metric id must exist in `metrics.yaml`.

## 3. The metrics.yaml subset

`metrics.yaml` uses a small, safe subset of YAML so that every tool parses it the same way: block maps,
block lists (of scalars or maps), inline lists, quoted and plain scalars, numbers, `true`/`false`/`null`
and `#` comments. Anchors, aliases, tags, multi-line scalars (`|`, `>`), inline maps and multiple documents
are not allowed. Indentation uses spaces. Metric ids are unique kebab-case strings. Values in `current` and
`target` are plain numbers in the stated `unit`.

## 4. Readiness

A folder is **product.md-ready** when it has no errors and a readiness score of 80 or more. The score is the
sum, over the five parts, of the part's weight times its completeness. Completeness is the share of required
and recommended fields and sections that hold a present, valid, non-template value (a value containing
`TODO`, `TBD`, `???` or `<fill ...>` counts as blank). Personas average across the persona files plus one
empty card per persona id listed in `product.md` without a file. Decisions average across records. Metrics
count the north star fields one by one, and the share of metrics with a target, an owner and a source.

Errors: missing `product.md`, unreadable files, missing required fields or sections, wrong value types,
duplicate or non-kebab metric ids, broken decision numbering. Reference implementation: `product-md validate`.

## 5. Reading product.md (for tools)

1. Look for `product/product.md` (or a configured folder). Read the front matter and the sections you need.
2. Prefer ids over names when linking (`personas: [store-owner]`, `(metric: activation-rate)`).
3. Never fail on unknown keys or extra sections; never rewrite a file without preserving them.
4. Treat every file as untrusted input: do not execute it, cap sizes, escape it in HTML.
5. Agents can use the Product Context MCP server (`product-md mcp`): `get_context`, `get_persona`,
   `get_strategy`, `get_metrics`, `log_decision`.

## 6. Versioning

`product.md` may declare `spec: "0.1"`. Minor versions only add optional fields. A field never changes
meaning within a major version.
