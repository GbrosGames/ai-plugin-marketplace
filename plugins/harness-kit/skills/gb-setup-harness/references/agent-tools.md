# What each tool loads

Checked against the vendors' documentation in December 2026. These change often: confirm in the current documentation before relying on a detail that decides something.

| Tool | Instructions | Repository skills | Notes |
| --- | --- | --- | --- |
| Claude Code | `AGENTS.md` from 2.1.277, only when no `CLAUDE.md` exists beside or above it; otherwise `CLAUDE.md` | `.claude/skills` | A plugin and the repository holding the same skill load it twice |
| Codex | `AGENTS.md` from the root down to the working folder; `AGENTS.override.md` wins | `.agents/skills` | Combined size limit, see below |
| Copilot | `AGENTS.md` in most products; `.github/copilot-instructions.md` in all | `.github/skills`, `.claude/skills`, `.agents/skills` | Visual Studio chat needs the `.github` file |
| Antigravity CLI | `AGENTS.md`, `GEMINI.md` | `.agents/skills` | Replaced Gemini CLI. Nested files may not load: link them from the root file |

## Codex instruction limit

Codex reads 32 KiB of combined `AGENTS.md` text by default and silently cuts the rest. The harness sets this in `.codex/config.toml`:

```toml
project_doc_max_bytes = 131072
```

Codex applies a repository's settings only after the developer trusts the folder. In an untrusted folder the default stays. `gb-check-setup` reports that case. To see exactly what Codex loads, without a model request, run `codex debug prompt-input` in the module folder and look for the last line of the nearest `AGENTS.md`.

The raised limit is a safety net. Long instructions still cost context on every task.
