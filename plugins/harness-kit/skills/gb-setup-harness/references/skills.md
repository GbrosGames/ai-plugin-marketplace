# Pinned skills

The `skills` command line tool installs skills into the repository and records source, version and content hash in `skills-lock.json`. Commit the lock file and the installed folders. It needs Node.js. Set `DISABLE_TELEMETRY=1` to turn off its anonymous usage reports.

```sh
npx skills add <owner/repo> --list
npx skills add <owner/repo>#<tag or commit> --skill <name> [<name> ...] -a codex -a claude-code --copy -y
npx skills check
npx skills update <name>
npx skills install --frozen-lockfile
```

`-a codex` writes `.agents/skills`; `-a claude-code` writes `.claude/skills`. Use `--copy` so Windows gets real files.

## The `gb-` skills

Install them from the marketplace this plugin came from. Find its source with `claude plugin marketplace list` or `codex plugin marketplace list`. If neither shows it, ask, and leave the source as an open question instead of guessing one. A useful first set is `gb-sync-harness`, `gb-check-setup`, `gb-verify-handoff`, `gb-commit` and `gb-document-repository`. Leave `gb-setup-harness` in the plugin: a repository needs it once.

After that, turn the plugin off for this repository so that the skills do not load twice, for example `claude plugin disable harness-kit --scope local`.

If the source cannot be reached, do not copy the files by hand, because they would have no version. Report the command as a remaining step, and say that until then only people with the plugin can refresh the copies.

## Unity projects

A folder with `ProjectSettings/ProjectVersion.txt` is a Unity project. Recommend the first two always and the third when it fits:

1. **Unity CLI**, the `unity` command. The official `unity-cli` skill has the current install command for each system. Add it to `tools` in `harness.json`: `{ "name": "Unity CLI", "command": ["unity", "--version"], "install": "See .agents/skills/unity-cli/SKILL.md" }`.
2. **Unity's official skills**, from `Unity-Technologies/skills`. Start with `unity-cli`, `unity-pipeline` and `unity-package-management`. Offer others from `--list` that fit the project. `unity-pipeline` needs the `com.unity.pipeline` package in the project: ask before you add it. Install these skills before you write `AGENTS.md`, because a new project takes its test and compile commands from them.
3. **`unity-worktree-cow`**, from `Unity-Technologies/unity-worktree-cow`, when developers or agents work in several checkouts at once. Its fast copies need a file system that can clone files; on Windows that is a ReFS Dev Drive.

Unity also publishes a plugin with one entry skill, `Unity-Technologies/unity-agent-plugin`. It is installed per person, so its version is not controlled by the repository. Prefer the pinned skills when the team must work with the same version.

## Other external skills

Add one only when the team uses it. Read its `SKILL.md` and scripts first: a skill can run commands. Pin a tag, or a commit from `git ls-remote <url> HEAD` when there are no tags. To change an external skill, move the difference into `AGENTS.md` when it is a rule; otherwise rename the skill and own it. A local edit under the original name is lost at the next update.
