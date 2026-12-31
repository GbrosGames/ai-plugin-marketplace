# `.ai/meta/harness.json`

| Field | Meaning |
| --- | --- |
| `agents` | Tools the team uses: `claude`, `codex`, `copilot`, `antigravity` |
| `instructionSource` | The file people edit |
| `instructionCopies` | Files generated from it |
| `skillSource` | The skill folder people edit |
| `skillCopies` | Folders generated from it |
| `codexInstructionLimitBytes` | Written to `.codex/config.toml` |
| `requiredFiles` | Optional. Files each developer must have locally, such as an untracked settings file |
| `tools` | What a developer's machine needs |

Each entry in `tools`:

```json
{
  "name": "Node.js",
  "command": ["node", "--version"],
  "minVersion": "22.0",
  "install": "https://nodejs.org"
}
```

- `command` is a list, runs without a shell, and must print a version and exit. The machine check runs these commands, so treat a change here like a change to a build script.
- `matchVersion` replaces `minVersion` when a project file owns the version: `{ "file": ".nvmrc", "pattern": "([0-9.]+)" }`. The first group is the version that must match exactly. Add `"atLeast": true` to accept newer versions.
- `"required": false` makes a missing tool a remark instead of a failure.
- `install` is shown to the developer and never run.
- Checked without an entry: Git, Git LFS, the Unity Editor in `ProjectVersion.txt`, the .NET SDK for `global.json` or the target frameworks, and Node.js for `engines.node` in the root `package.json`.

Never put a secret, a personal path or a machine name in this file.
