# Changelog

## Unreleased

- Improve report navigation, keyboard focus, mobile controls, and print behavior while retaining the tool-specific visual system.

All notable changes are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the project uses [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-05

### Added

- `SPEC.md` v0.1: the `/product/` folder with `product.md`, `personas/*.md`, `metrics.yaml`, `strategy.md` and `decisions/`, field and section tables, the metrics.yaml YAML subset and the readiness rule.
- JSON Schemas for every file in `schema/`, generated from the same tables as the validator.
- `product-md init`: interactive scaffolder (readline prompts) with `--yes`, `--only` and `--force`.
- `product-md validate`: 13 rules, readiness score out of 100, terminal, JSON, Markdown and SARIF output, `--fail-under`, `--max-warnings`.
- `product-md report`: HTML report drawn as a library catalogue drawer, 1200x630 SVG share card, "product.md-ready" badge.
- `product-md context` and `get`: the deterministic context bundle agents read.
- `product-md log-decision` (decision-ledger compatible records).
- Product Context MCP server: `get_context`, `get_persona`, `get_strategy`, `get_metrics`, `log_decision`, `validate_context`.
- Optional BYOK `validate --llm` suggestions (Anthropic, OpenAI-compatible, Ollama), off by default.
- Agent Skill, GitHub Action, bundled Parcelpoint and starter examples.

[0.1.0]: https://github.com/yashkkapilesh/product-md/releases/tag/v0.1.0
