---
name: gb-document-repository
description: "Write or refresh a repository's .ai knowledge files (core, architecture, development and api) from its real code, so agents know how the project works. Use when the .ai folders are empty or outdated, or when the user asks to document the architecture, conventions, development workflow, or how a library is used here for agents. Not for user manuals, READMEs, changelogs or code comments."
---

# Document the repository for agents

Every statement must come from something you opened in this repository. If you cannot find evidence, leave it out or list it as a question.

## 1. Scope

Read `.ai/index.md`, `.ai/meta/maintenance.md` and `AGENTS.md`. If `.ai` does not exist, suggest `gb-setup-harness`, and create only the files the user asked for if they want to go on without it.

Cover the areas the user named, otherwise all four. On a large repository, propose the file list first and start with the parts that change most often: `git log --since="6 months ago" --name-only --format=` shows them.

## 2. Gather

[What belongs where](references/areas.md) lists the questions for each area and where the answers usually are. Start with project files, entry points, CI and tests, then follow the main flow through the code. Look at two or three examples before you call something a convention, and note the exceptions.

When a file already exists, check each of its claims against the code. Keep what is right, including reasons that only a person could know. Correct what is wrong. Never replace a whole file to restyle it.

## 3. Write

- One topic per file. If the user wants it short, one `overview.md` and one `workflow.md` are enough. Files are named after their topic: `architecture/data-flow.md`, `api/serilog.md`.
- Open with one sentence on when the file matters. Then the facts, in the order a reader needs them.
- Link to real paths, and use a short excerpt only when the pattern is hard to describe.
- Prefer what surprises: reasons, limits, traps, ordering, ownership. Skip what the code or general knowledge already says.
- Name the project file that holds a version instead of the version.
- Leave an area empty when there is nothing worth writing. An empty area is better than filler.

Add each file to `.ai/index.md` with when to read it.

## 4. Check

Run `scripts/sync-harness.mjs check` from the `gb-sync-harness` skill if it is available. It finds paths that do not exist and files missing from the index. A path it marks may still be right, so judge each one. Without the script, check both by hand. Run a documented command when it is safe and quick; mark the rest `not verified`, for example when dependencies are not installed. A small throwaway script outside the repository can confirm a surprising behaviour.

## 5. Report

List files written or changed, statements corrected with the old and new claim, questions only the team can answer, and areas left empty with the reason. Do not commit.
