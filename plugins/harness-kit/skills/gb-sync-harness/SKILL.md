---
name: gb-sync-harness
description: "Find and fix drift in a repository's AI harness: instruction copies and skill folders that differ between Claude Code, Codex, Copilot and Antigravity, stale paths and commands in agent documents, an instruction file too long for Codex, and external skills with updates. Use when agents behave differently between tools, after editing AGENTS.md or a skill, or to check for skill updates. Not for syncing git branches, or for first-time setup."
---

# Keep the harness in step

Run the script first; it needs only Node.js and Git. Checking changes nothing.

```sh
node <this skill's folder>/scripts/sync-harness.mjs check --root <repository>
```

If it says the harness is not set up, show what it found and suggest `gb-setup-harness`. Do not guess which copy is the source.

## 1. Read the states

Claude Code reads skills from `.claude/skills`; Codex, Copilot and Antigravity read `.agents/skills`. All read `AGENTS.md`, unless a `CLAUDE.md` hides it from Claude Code. If the repository is in step and tools still differ, look outside it: personal settings and skills, or a folder that is not trusted in Codex.

| State | Meaning | Action |
| --- | --- | --- |
| missing, behind | The copy is absent, or equals an older source | `apply` updates it |
| ahead | The copy was edited and the source is its older version | Show the difference. The edit probably belongs in the source, but ask first |
| diverged, edited by hand | Both may hold wanted changes | Show the difference and ask what to keep |
| no source | A copy without an original | Ask whether to move it to the source or delete it |
| hides AGENTS.md | A `CLAUDE.md` stops Claude Code from reading `AGENTS.md` | Move its lines, or import `AGENTS.md` from it |
| listed but not installed | The lock file names a skill that is absent | Restore it with the shown command |

## 2. Review the documents

The script marks missing paths with `REVIEW`. A file may be named on purpose, for example as an output, so judge each one. Then check what the script cannot:

- Commands in `AGENTS.md` still exist in the project files or CI.
- Versions and tool names match the project files.
- Two files do not state different rules for the same thing.

## 3. Check external skills

If `skills-lock.json` exists, run `npx skills check` with `DISABLE_TELEMETRY=1`. It uses the network and changes nothing. For each update, summarize what changed upstream and recommend update, stay or drop. A skill edited locally loses the edit on update, so show the edit first.

## 4. Fix

If the user asked only for a check, report and stop. If they asked to sync or fix, correct the source before you copy it. A path or command with one clear replacement can be fixed at once; ask about any other rule. Then run `apply`: it changes only missing copies, copies that equal an older source, and the Codex limit. Everything else needs a yes for that item:

- To keep an edit from a copy, put it in the source, show the result, then run `apply --force <skill>`.
- To replace an instruction copy that was edited by hand, move the wanted lines to the source, then run `apply --force <file>`.
- `--prune <skill>` deletes a copy without a source.
- `npx skills update <skill>` updates an external skill. Run `apply` afterwards.

Run `check` again. Report what changed, what waits for a decision, and what was not checked. Do not commit.

## In CI

When this skill is stored in the repository, `node .agents/skills/gb-sync-harness/scripts/sync-harness.mjs check` returns 0 when in step, 1 for differences and 2 when it could not run.
