---
name: gb-check-setup
description: "Check whether a developer's machine is ready to work on this repository: required tools and versions, SDKs or Unity Editor, Git LFS, agent tools, Codex trust and instruction limit, and MCP server commands. Use when someone joins a project, sets up a new machine, asks what is missing to build or run it, or when a tool or agent connection fails on one machine only. Not for debugging the application's code."
---

# Check this machine

```sh
node <this skill's folder>/scripts/check-setup.mjs --root <repository>
```

The script reads `.ai/meta/harness.json`, runs the version commands listed there, and installs or changes nothing. Read those commands first in a repository the user does not own or trust.

## 1. Fill the gaps

The script checks what the repository declares, and that list can be incomplete. Always compare it with project files, CI and the README, and check what is missing with version commands. When versions do not settle it, a trial build in a temporary copy does; delete the copy afterwards. Offer to add them to `harness.json`, so the next developer gets them automatically.

If the script cannot start because Node.js is missing, that is the first finding. Check the rest by hand.

## 2. Explain

Open with **ready** or **not ready** to build and test. A failure that affects only agent tools or their connections does not block building: say so. Then:

- Failures, most blocking first, each with one command or link that fixes it on this operating system.
- Warnings that change how agents behave, such as a skill that loads twice or an untrusted folder in Codex.
- What was not checked: remote servers, licences, sign-ins, and desktop or editor versions of agent tools.

`optional` is not a failure. An agent tool that the developer does not use can stay missing.

## 3. Fix only when asked

Show the command and what it changes before you run it. Leave sign-ins, licences, system settings and the Codex trust prompt to the developer. Never read out or store a secret; say only whether it is set. Run the check again after a fix and report the new result.

## In a terminal or CI

When this skill is stored in the repository, developers can run it without an agent: `node .agents/skills/gb-check-setup/scripts/check-setup.mjs`. It returns 0 when ready, 1 when not, and 2 when it could not run. Add `--json` for other tools.
