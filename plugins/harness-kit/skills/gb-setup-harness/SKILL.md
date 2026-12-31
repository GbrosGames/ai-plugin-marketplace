---
name: gb-setup-harness
description: "Create or adopt a shared AI harness in a repository: one AGENTS.md, the .ai knowledge folders, shared skills with a lock file, and settings for Claude Code, Codex, Copilot and Antigravity. Use when the user starts a new repository, asks to set up or initialize agent instructions, or wants to move scattered CLAUDE.md, GEMINI.md or Copilot files into one source. Not for refreshing a harness that is already set up."
---

# Set up the harness

Result: every agent tool reads the same instructions and skills, and `.ai/meta/harness.json` records what is a source and what is a copy.

## 1. Look before asking

Work from the repository root and read `git status --short` first. Collect:

- Existing instruction files: `AGENTS.md`, `CLAUDE.md`, `.claude/CLAUDE.md`, `GEMINI.md`, `.gemini/`, `.github/copilot-instructions.md`, `.github/instructions/`, `.cursor/rules/`, and nested copies beside modules.
- Existing skill folders, `skills-lock.json`, hooks, `.mcp.json` and `.codex/config.toml`.
- Stack, versions, and the build, test, lint and run commands. Take them from project files and CI, never from habit.

If `.ai/meta/harness.json` exists, the harness is already set up. Use `gb-sync-harness` to refresh it and stop here.

Ask only what the repository cannot answer: which agent tools the team uses, and what the project is for when no document says so. Ask in one message and offer a default (all four tools). If nobody can answer, use the default and say so.

## 2. Plan

Read [layout](references/layout.md) for the target files and the reason for each. Read [agent tools](references/agent-tools.md) for what each tool loads.

- **New or empty harness:** write the files from step 3 directly. The request is the approval. Never overwrite a file that exists.
- **Existing harness:** show a table first, with one row per existing file: where its content goes (`AGENTS.md`, a `.ai` file, a nested `AGENTS.md`, a skill, or dropped) and why. Check every rule against the project files and CI, also one that only a single file states. Where the evidence settles a contradiction, recommend that side; ask only about the rest. Name two things as their own approval items: replacing the text of an existing `.github/copilot-instructions.md`, and moving skills to `.agents/skills`. Wait for approval. Then write the new files, keep the other originals, and show what the originals contain that the new files do not. Remove originals only after a second, explicit yes. Approval given in advance counts when it names the files and Git can restore them; then report what was dropped and the restore command.

An existing `CLAUDE.md` hides `AGENTS.md` from Claude Code, so say that the new file takes effect there only when the old one is removed.

## 3. Write

1. `AGENTS.md` from [the template](assets/agents-template.md). Replace every `{placeholder}`, delete rows and sections that do not apply, and stay under 200 lines. Every command must come from the repository; mark one you did not run as `not verified`.
2. `.ai/` from `assets/ai/`. Keep empty areas: they show where knowledge belongs. Do not fill them here; `gb-document-repository` does that from the code.
3. `.ai/meta/harness.json`. Keep only the chosen tools in `agents`. Keep `.claude/skills` in `skillCopies` only with Claude Code, `.github/copilot-instructions.md` in `instructionCopies` only with Copilot, and `codexInstructionLimitBytes` only with Codex. Add to `tools` what a developer needs to build and test. [Harness settings](references/harness-json.md) explains each field.
4. Existing skills: move each approved one to `.agents/skills/`. Step 5 writes the copies.
5. One nested `AGENTS.md` for a module only if it has rules of its own, linked from the root file.
6. For C# repositories, mention `gb-csharp-standards` from `csharp-kit`, which can add an `.editorconfig`.

## 4. Pin the skills in the repository

Follow [skills](references/skills.md): install the `gb-` skills and the external skills the team wants through the lock file, so every developer and every tool gets the same version. **For a Unity project, always recommend Unity's official skills and the Unity CLI** listed there. Show the exact commands and get a yes before downloading third-party skills.

## 5. Generate the copies and check

Run the script from the `gb-sync-harness` skill, which sits beside this one:

```sh
node <gb-sync-harness folder>/scripts/sync-harness.mjs apply --root <repository>
node <gb-sync-harness folder>/scripts/sync-harness.mjs check --root <repository>
```

It creates the Copilot copy, the Claude Code skill copy and the raised Codex instruction limit. A hand-written Copilot file is not overwritten: once its replacement is approved, add `--force .github/copilot-instructions.md`. The second run must end with 0 problems, apart from an original that still awaits approval.

## 6. Report

List created files, the originals that remain and what they wait for, commands not verified, and skills not installed with the command to install them. Suggest `gb-document-repository` as the next step, and `gb-check-setup` for each developer. Do not commit.
