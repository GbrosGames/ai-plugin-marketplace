---
name: gb-verify-handoff
description: "Prove that finished work is ready to hand over: find and run the repository's own build, test, lint and format checks, check the change against the written rules, and report what passed, failed or did not run. Use when the user asks whether a change is done, ready for a pull request or safe to hand over, or before you claim that a task is finished. Not for writing new tests or fixing a known failure."
---

# Verify before handing over

A check counts only if it ran on the current files and you read its result.

## 1. What changed

Read `git status --short` and the diff, including staged and untracked files. If the tree is clean, use the branch's commits since it left the default branch, and say so. Compare the change with what was asked: anything missing, and anything extra.

## 2. Which checks apply

Look in this order and note where each command came from: `AGENTS.md` or other agent instructions, CI workflows, task files (`package.json`, `Makefile`, `justfile`, solution or project files), contribution guide.

Choose those that cover the change: build or type check, tests, lint, format in check-only mode, and generated files. Skip checks that deploy, publish, migrate, delete, or need secrets, and report them as not run.

If no check covers the changed behaviour, or the repository has none, say that. Then exercise the change through its normal entry point, on temporary data, with a normal, an edge and a wrong input.

## 3. Run

- First the check closest to the change, then the full set once.
- Do not repeat a run that passed if no file changed since.
- For a failure, find out whether the change caused it. Compare with a clean checkout in a temporary folder or worktree, never by discarding the user's changes.
- A tool that is not available is a check that did not run. Do not install it without asking. Do not replace the check silently.
- Never weaken, skip or delete a check to make it pass.

Fix only what the user asked you to fix. Otherwise report it.

## 4. Written rules

Read the rules that cover the changed files and check the diff against them. For C# use `gb-review-csharp` if it is available. Look for leftovers: debug output, disabled code, secrets, personal paths, and documents that the change made wrong.

## 5. Clean up

Remove temporary files that this work and its checks created. Leave everything else, and list files whose origin you do not know.

## 6. Report

Open with one line: **ready**, **not ready**, or **ready except for checks that did not run**.

| Check | Command | Result |
| --- | --- | --- |
| Tests | `npm test` | Passed, 42 tests; none covers the new command |
| Integration tests | `npm run test:db` | Did not run: needs a database |

Then the failures with the relevant output, rule violations by `file:line`, and the exact command for everything that did not run. Never write "should work". Do not commit.
