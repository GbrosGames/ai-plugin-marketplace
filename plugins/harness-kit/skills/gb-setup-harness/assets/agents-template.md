# {Project name}

{One or two sentences: what it is, who uses it, what it is built with.}

This file is the source of the project's agent instructions. `.ai/meta/maintenance.md` explains the copies and how to update them.

## Commands

| Task | Command | Verified |
| --- | --- | --- |
| Install | `{command}` | {yes or not verified} |
| Build | `{command}` | {yes or not verified} |
| Test | `{command}` | {yes or not verified} |
| One test | `{command}` | {yes or not verified} |
| Lint or format | `{command}` | {yes or not verified} |

## Where to look

Read `.ai/index.md`, then only the files that match the task.

| Path | What it holds |
| --- | --- |
| `{folder}/` | {purpose} |

Modules with their own rules: {links to nested AGENTS.md files}

## Rules for the code

- {Only rules a competent developer would get wrong here. Link to `.ai/core` for the full standard.}

## How to work

- Read `git status` before the first change, and leave changes you did not make alone.
- Read the code you will change and its callers before proposing how to change it.
- Fix the cause. If a workaround is unavoidable, call it one.
- Reproduce a defect before fixing it, then check the fix the same way.
- Run the checks above before calling work done. Say what passed, what failed and what did not run. Never write "should work" for something you did not run.
- Delete the temporary files you created.
- Commit, push and publish only when asked. {Commit message format, with one real example.}
