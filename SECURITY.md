# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | Yes |
| < 0.1 | No |

## Reporting a vulnerability

Please **do not open a public issue**. Use GitHub private vulnerability reporting:
**Security > Report a vulnerability** on this repository.

- Acknowledgement within **3 business days**.
- Initial assessment and severity within **7 days**.
- Fix or mitigation for high or critical issues targeted within **30 days**, with credit if you want it.

## Scope

In scope: the CLI, library, MCP server, GitHub Action and the HTML, SVG and Markdown they generate. For
example: XSS in reports or cards, front matter injection through `log_decision`, path traversal through
`--dir` or the MCP `dir` argument, denial of service on crafted YAML, leaking API keys.

Out of scope: vulnerabilities in LLM providers, and attacks that need someone who can already run commands on
your machine.

## Threat model (local-first)

- **Untrusted input**: every file in `product/` and every MCP argument is untrusted. No `eval`, no shell, no
  dynamic `import`. Files are capped at 1 MB, folders at 500 files; symlinks are skipped.
- **Parsing**: front matter and metrics.yaml use small safe parsers (no tags, anchors or code). Prototype keys
  are rejected.
- **Writing**: `init` never overwrites without `--force`; `log_decision` writes only new files (`wx`) inside the
  product folder, and flattens and escapes text so it cannot inject front matter or headings.
- **Paths**: `--dir` and the MCP `dir` argument are resolved and must stay inside the working directory.
- **Generated output**: every user-derived string is escaped. Reports carry a strict CSP
  (`default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:`) and load nothing external.
- **Network**: none by default. `--llm` is opt-in, HTTPS only (plain HTTP only to localhost for Ollama), with a
  30-second timeout. Keys come from env vars and are never written to disk or logs.
- **Supply chain**: zero runtime dependencies. CI actions are pinned to full commit SHAs.
