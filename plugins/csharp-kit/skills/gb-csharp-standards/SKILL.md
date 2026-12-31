---
name: gb-csharp-standards
description: "Shared C# coding standards for writing or changing C# in any .NET or Unity project, including naming, var, access modifiers, member order, early exit and the no-comments rule. Use before you write, edit or refactor .cs files, when the user asks for our C# conventions, or to add an .editorconfig that enforces them. Not for reviewing an existing diff (use gb-review-csharp) or for other languages."
---

# C# standards

## 1. Find out which rules apply

Read, in this order. A later one wins:

1. [Shared rules](references/rules.md): always.
2. [Unity rules](references/unity.md): when `ProjectSettings/ProjectVersion.txt` exists or the code uses `UnityEngine`.
3. [Performance rules](references/performance.md): only when the repository or the user marks the code as performance-critical.
4. The repository's additions and exceptions: `.ai/core/coding-standards.md`, `AGENTS.md`, `.editorconfig` and analyzer settings.

If the repository plainly follows another convention, such as `_camelCase` fields enforced by its `.editorconfig`, follow the repository in existing code and mention the difference once. Do not mix two styles in one file.

## 2. Write

- Apply the rules to the code you add or change. Do not restyle untouched code unless asked.
- Leave generated and third-party code alone.
- Use language features the project's language version supports. Unity projects are usually on C# 9.
- Before you add a helper, search for one that already does it.

## 3. Check

Build with the project's own command, and run `dotnet format <solution or project> --verify-no-changes --include <files>` when the project supports it. It needs the path when the current folder holds no solution, and it reports only rules that an `.editorconfig` sets. Go through the rules that no tool checks: full names, comments, member order, early exit, duplication. Say what you ran. If the build cannot run here, say that too.

## Adding enforcement

When the user asks for it, use [the template](assets/csharp.editorconfig):

1. If an `.editorconfig` exists, show the rules that differ and merge only what is approved. Never replace the file.
2. Start with warnings. In an existing project, add the template, then count the violations with `dotnet format <solution or project> --verify-no-changes` and report the number before you change any code.
3. For .NET SDK projects, `<EnforceCodeStyleInBuild>true</EnforceCodeStyleInBuild>` in `Directory.Build.props` shows the rules in the build. Unity ignores that file: there the rules appear in the IDE.

The template cannot check names, comments, member order, early exit or duplication. `gb-review-csharp` covers those.

## Recording exceptions

Write only what differs from the shared rules, with the reason, in `.ai/core/coding-standards.md`. Do not copy the shared rules into the repository.
