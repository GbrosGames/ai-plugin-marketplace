# Target layout

| Path | Role |
| --- | --- |
| `AGENTS.md` | The one source of project instructions. Under 200 lines: every tool loads it on every task. |
| `<module>/AGENTS.md` | Rules for that module only. Never repeats the root file. |
| `.github/copilot-instructions.md` | Generated copy of `AGENTS.md`, for Copilot versions that do not read it. Never edited by hand. |
| `.ai/index.md` | Says which file to read for which task. Agents read this, then only what they need. |
| `.ai/core/` | What the project is, coding standards or their exceptions, code organization. |
| `.ai/architecture/` | How the parts fit together, and decisions with their reasons. |
| `.ai/development/` | Workflow, build and test, dependencies, performance, common patterns. |
| `.ai/api/` | One file per library, third-party or own: how this project uses it. |
| `.ai/meta/` | `harness.json` (sources, copies, required tools) and the maintenance rules. |
| `.agents/skills/` | The one source of skills. |
| `.claude/skills/` | Generated copy for Claude Code. Real files, because links are unreliable on Windows. |
| `skills-lock.json` | Source and version of every skill that came from elsewhere. |
| `.codex/config.toml` | Raises the Codex instruction limit for this repository. |

## Choices that matter

- **No root `CLAUDE.md`.** Claude Code 2.1.277 and later reads `AGENTS.md` when no `CLAUDE.md` or `.claude/CLAUDE.md` exists. If the team must support older versions, or needs Claude-only lines, keep a `CLAUDE.md` whose first line is `@AGENTS.md` and add only those lines.
- **Instructions or `.ai`?** A rule needed on most tasks goes in `AGENTS.md`. Something needed on some tasks goes in `.ai`. Something that is a repeated procedure becomes a skill.
- **One home per fact.** Other files link to it.
- **No hand-written counts, dates or line numbers** about the files themselves. They go stale without anyone noticing.
- **Versions** live in the project files. Documents name the file instead of the number.
