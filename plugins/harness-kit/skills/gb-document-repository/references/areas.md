# What belongs where

Not every question applies. Write a file only when its answers would change how someone works.

## core

| File | Questions | Evidence |
| --- | --- | --- |
| `project-context.md` | What does it do, for whom? What are the main terms? What is out of scope? | README, entry points, domain types |
| `coding-standards.md` | Which rules hold beyond the language's defaults? Which are enforced, and by what? | Formatter, linter and analyzer settings, repeated patterns |
| `code-organization.md` | Where does new code go? Which dependencies between parts are forbidden? | Folder tree, project references, import rules |

If shared standards come from a skill, such as `gb-csharp-standards`, record only additions and exceptions here.

## architecture

| File | Questions | Evidence |
| --- | --- | --- |
| `overview.md` | What are the parts, what does each own, and how does a request or frame travel through them? | Startup code, dependency registration, public interfaces |
| `<subsystem>.md` | What must always hold? What is its life cycle? Where is it extended? | The subsystem's code and tests |
| `decisions.md` | What was chosen over what, and why? | Commit messages, pull requests, design notes. Do not invent a reason |

A small Mermaid diagram helps when more than three parts interact.

## development

| File | Questions | Evidence |
| --- | --- | --- |
| `workflow.md` | How do you go from a clean checkout to a running, tested change? Which steps are slow or manual? | CI, scripts, task runners |
| `testing.md` | Which kinds of test exist, where, and when is each expected? How do you run one? | Test projects, CI |
| `dependencies.md` | How is a dependency added? Which are pinned or patched, and why? | Manifests, lock files, history |
| `performance.md` | Which paths are measured or limited? How are they measured? | Benchmarks, budgets, profiler code |
| `common-patterns.md` | Which patterns repeat across the code, and which file is the best example? | Three or more real uses |

## api

One file per library whose use here is not obvious from its own documentation, third-party or own.

- Why this project uses it, and where it is wrapped or configured.
- The calls and patterns used here, with a path to a good example.
- Traps met here, and what not to use.
- The manifest that holds its version, and a link to the official documentation for that version.

Skip libraries that are used in the ordinary way.
