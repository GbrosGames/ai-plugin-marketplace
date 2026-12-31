# GbrosGames Plugins

Git-backed plugin marketplace for Codex and Claude Code. Each plugin has one shared skill tree for both clients.

## Promo Kit 1.0.0

Install from a local checkout. Run the pair for your client from the repository root, skipping marketplace registration if already configured.

```sh
codex plugin marketplace add "$PWD"
codex plugin add promo-kit@gbrosgames-plugins

claude plugin marketplace add "$PWD"
claude plugin install promo-kit@gbrosgames-plugins
```

In a new Codex chat select `promo-kit:product-promo` or use `/promo-kit:product-promo` in Claude Code. Try “Map this editing feature to a six-second pilot and identify missing proof.” Enter any stage directly.

| Skill | Handoff |
| --- | --- |
| product-promo | Claim evidence, gaps, alternate orders and pilot |
| motion-pitch-deck | Three treatments per idea and selected settings |
| storyboard-review | Edited sequence and revision decisions |
| storyboard-to-remotion | Editable Cut.tsx candidate and reimport diff |
| procedural-promo-audio | Short audition, cue sheet, stem and mix direction |
| promo-polish | Encoded comparison and timecoded QA |
| campaign-versions | Independent channel edits |
| storefront-media | Gallery decisions, crops and upload map |
| creative-review-workspace | Restartable comparison UI and JSON export |

### Local smoke test

Use Python 3.10+ and open the printed URL. The default [review launcher](plugins/promo-kit/review.py) uses a small fictional 24 fps project. Pick a treatment, reorder, edit notes, reload, export and reimport. The last two commands create and serve a separate six-second FFmpeg audio comparison. Stop each server with Ctrl+C.

```sh
python tests/smoke.py
python plugins/promo-kit/review.py
python plugins/promo-kit/audition.py demo-loops
python plugins/promo-kit/review.py demo-loops
```

See the [campaign workflow](plugins/promo-kit/workflow.md) for asset mappings, timing and approval boundaries. The plugin supplies editorial tools and templates. Campaigns supply media and rendering code. The production kit owns resolution, synthesis and checks.

### Integration checks

Configure `GBROS_PRODUCTION_TOOLS` with the local media-kit executable. Use the paths to the shared fixture, private snapshot directory, public dist directory, external index and authorized media directories in place of the uppercase arguments. All generated test projects are temporary. See [review and delivery](plugins/promo-kit/workflow.md#review-and-delivery) for permission gates and the production handoff.

```sh
python tests/gates.py INDEX DIST SAMPLES GENERATORS
python tests/handoff.py PRIVATE_SNAPSHOT DIST
node tests/review.cjs FIXTURE PRIVATE_SNAPSHOT INDEX SAMPLES GENERATORS DIST
```

- Pass the shared fixture directory to `python tests/smoke.py FIXTURE`. Set GBROS_PRODUCTION_TOOLS to the media-kit executable to also compare expected.json, a 12-frame shift and Relay timing.
- Run `node tests/review.cjs FIXTURE` with Playwright, Chrome, Python and FFmpeg. Set PROMO_PLUGIN to an installed plugin directory to test relocation.
- Run `python plugins/promo-kit/review.py --candidate FIXTURE/sequence.json NEW_DIR`, then `media-kit timeline resolve FIXTURE/promo.json --out NEW_DIR`. Run `node tests/player.cjs NEW_DIR` with Playwright, Chrome, esbuild, React, React DOM, Remotion and @remotion/player available to Node. This checks local frame numbers using a diagnostic layer.
- For isolated client tests set CODEX_HOME and CLAUDE_CONFIG_DIR to separate new temporary directories before installing every plugin. Run `python tests/discovery.py CODEX_EXECUTABLE` with the native executable and `claude plugin details promo-kit` plus `claude plugin details prompt-kit`. These checks require no model prompts.

The next integration check is to replace the fixture tone with an approved pinned sound, supply the campaign renderShot implementation, render audio and silent cuts, then retime and verify decoded sync after relocation. Preserve approvals separately for export and publication.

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

## Harness Kit 1.0.0

One AI harness for every agent tool: `AGENTS.md` and `.agents/skills` are the source, and the files that Claude Code and Copilot need are generated from them.

```sh
codex plugin marketplace add GbrosGames/ai-plugin-marketplace
codex plugin add harness-kit@gbrosgames-plugins

claude plugin marketplace add GbrosGames/ai-plugin-marketplace
claude plugin install harness-kit@gbrosgames-plugins
```

Open a repository and say “Set up our agent harness here”. The skill then pins the other skills in that repository, so everybody works with the same version. Turn the plugin off there afterwards: `claude plugin disable harness-kit --scope local`.

| Skill | What it does |
| --- | --- |
| `gb-setup-harness` | Creates `AGENTS.md`, `.ai/`, shared skills and settings, or moves existing files into that layout after approval. |
| `gb-document-repository` | Writes core, architecture, development and API notes from the real code. |
| `gb-sync-harness` | Finds copies, paths and external skills that drifted, and fixes them without overwriting edits. |
| `gb-check-setup` | Tells a developer whether their machine is ready, with a fix for each gap. |
| `gb-verify-handoff` | Runs the repository's own checks and reports what passed, failed or did not run. |
| `gb-commit` | Commits in the repository's own style, split by change. Runs only when invoked. |

Its two scripts need Node.js 18+ and Git, and also run in a terminal or CI. Test them with `node --test tests/harness.test.mjs`.

## C# Kit 1.0.0

```sh
codex plugin add csharp-kit@gbrosgames-plugins
claude plugin install csharp-kit@gbrosgames-plugins
```

| Skill | What it does |
| --- | --- |
| `gb-csharp-standards` | Writes C# to one standard in .NET and Unity projects, and can add an `.editorconfig` for it. |
| `gb-review-csharp` | Reviews changes against the standard by file, line and rule. Changes nothing. |

A repository records only its additions and exceptions in `.ai/core/coding-standards.md`.

## Maintain the marketplace

[AGENTS.md](AGENTS.md) has the rules for adding, changing and releasing a plugin. Codex and Claude Code both load it when you work in this repository.

Run the offline checks from the repository root with Python 3.10+. The first covers every plugin's manifests, catalog entries, skills, links and version. The other two cover Promo Kit. GitHub Actions runs all three, plus `claude plugin validate --strict`, on each pull request and each push to `main`.

```sh
python tests/catalog.py --base origin/main
python tests/smoke.py
python tests/gates.py
```

To test a checkout, use its absolute path in place of `GbrosGames/ai-plugin-marketplace` in the registration commands. Claude Code also supports `claude plugin validate .` and `claude plugin validate ./plugins/prompt-kit` from the repository root.
