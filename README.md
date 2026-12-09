# GbrosGames Plugins

Git-backed plugin marketplace for Codex and Claude Code. Both catalogs install Prompt Kit from the same plugin directory.

## Install Prompt Kit

Run the commands for your client once the marketplace files are available on the GitHub default branch. Your client needs access to `GbrosGames/ai-plugin-marketplace`.

### Codex

```sh
codex plugin marketplace add GbrosGames/ai-plugin-marketplace
codex plugin add prompt-kit@gbrosgames-plugins
```

In Codex desktop, add `GbrosGames/ai-plugin-marketplace` using **Add plugin marketplace**, then install **Prompt Kit**. In a new chat, choose a Prompt Kit skill from the skill picker.

### Claude Code

```sh
claude plugin marketplace add GbrosGames/ai-plugin-marketplace
claude plugin install prompt-kit@gbrosgames-plugins
```

In an interactive session, you can also use `/plugin marketplace add GbrosGames/ai-plugin-marketplace` and `/plugin install prompt-kit@gbrosgames-plugins`. Try `/prompt-kit:improve` with a prompt you want to refine.

## Prompt Kit 1.0.0

| Skill | What it does |
| --- | --- |
| `improve` | Diagnoses what a prompt is missing and applies the matching technique. |
| `enhance` | Rewrites a prompt with concrete methods, evidence, and verification. |
| `raise-altitude` | Reframes a task as a ladder from deliverable to decision to durable process. |
| `assemble-crew` | Coordinates several disciplines and a red team, or produces a copy-ready prompt when subagents are unavailable. |

## Maintain the marketplace

Put each plugin under `plugins/<name>/` and keep its shared skills under `skills/`. Add its client manifests at `.codex-plugin/plugin.json` and `.claude-plugin/plugin.json` within the plugin directory, with matching names and versions. Add the package to both repository catalogs. Codex uses `.agents/plugins/marketplace.json` with `source.path`, and Claude Code uses `.claude-plugin/marketplace.json` with a string `source`. Resolve both paths from the repository root.

To test a checkout, use its absolute path in place of `GbrosGames/ai-plugin-marketplace` in the registration commands. Claude Code also supports `claude plugin validate .` and `claude plugin validate ./plugins/prompt-kit` from the repository root.
