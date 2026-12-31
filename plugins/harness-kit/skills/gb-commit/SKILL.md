---
name: gb-commit
description: "Commit the current work in well-formed commits that follow this repository's own message convention, split by logical change. Runs only when the user invokes it."
disable-model-invocation: true
---

# Commit

Invoking this skill authorizes local commits for the requested scope. It does not authorize a push, an amend of an existing commit, or a change to the files' content.

## 1. Read what is there

- `git status --short`, `git diff --cached --stat`, then `git diff --cached`. If nothing is staged, read `git diff` and the untracked files. The index decides, not your memory of the conversation.
- If something is staged, commit only that. If one file has staged and unstaged parts, keep the unstaged part out.
- If nothing is staged, stage exactly the files that belong to the request, by name, never with `git add -A`. If the request does not make the scope clear, show the status and ask.
- Stop if a merge, rebase or cherry-pick is in progress, or if there are conflict markers.

## 2. Look for passengers

Point out and leave out secrets, local settings, personal paths, large binaries, build output, and files the editor or tool rewrote without a real change. If one was already staged, ask before you unstage it. If a secret or local file is not ignored, recommend the ignore entry; do not add it.

## 3. Find the convention

A written rule in `AGENTS.md`, the contribution guide or a commit linter wins. Otherwise read `git log --no-merges --format='%s' -50` and follow the dominant form: prefix or scope, separator, case, tense, body. Take the name for the scope from earlier commits that touched the same paths: `git log --format='%s' -10 -- <path>`. If history has no pattern, use a short imperative sentence.

## 4. One change per commit

If the description needs "and" between unrelated ideas, split it. A change belongs together with its tests and its documentation. Each commit should build by itself. When one file holds two changes, split it only if you can stage the parts reliably; otherwise say so and keep them together.

## 5. Commit

Before the first commit, state the files and message of every commit. Then go on without waiting for an answer.

- The subject says what the commit does. Add a body when the reason is not visible in the diff.
- Pass the message with `git commit -F -` and a quoted heredoc, or from a temporary file outside the repository, so that quotes and special characters survive.
- Add trailers only when the repository or the user asks for them.
- Never use `--no-verify`. If a hook fails, report it and fix the cause only if that is part of the request. If a hook changed files, look at the change before you stage it.

Finish with `git log --stat -<number of commits>` and `git status --short`. Report the commits and what remains uncommitted.
