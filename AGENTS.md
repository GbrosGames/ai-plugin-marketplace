# Working in this repository

Plugin marketplace `gbrosgames-plugins` for Codex and Claude Code. Each plugin has one shared skill tree and a manifest per client. The repository is public: never commit credentials, private media or machine-specific paths.

## Layout

```
plugins/<name>/                    kebab-case; the plugin's permanent ID
  .claude-plugin/plugin.json       Claude Code manifest
  .codex-plugin/plugin.json        Codex manifest
  skills/<skill>/SKILL.md          shared by both clients
  <shared files>                   linked from skills as ../../<file>
.claude-plugin/marketplace.json    Claude Code catalog
.agents/plugins/marketplace.json   Codex catalog
tests/                             checks; nothing here ships to users
```

## Add a plugin

1. Create `plugins/<name>/skills/<skill>/SKILL.md`. Its frontmatter needs `name`, equal to the folder name, and a `description` that says when to use the skill.
2. Add both manifests with the same `name`, `version` and `description`. Start at `1.0.0`.

   `.claude-plugin/plugin.json`

   ```json
   {
     "name": "example-kit",
     "version": "1.0.0",
     "description": "What the plugin does.",
     "author": { "name": "Bart Grech" },
     "keywords": ["example"]
   }
   ```

   `.codex-plugin/plugin.json` has the same fields plus:

   ```json
   {
     "skills": "./skills/",
     "interface": {
       "displayName": "Example Kit",
       "shortDescription": "A few words",
       "longDescription": "One or two sentences.",
       "developerName": "Bart Grech",
       "category": "Productivity"
     }
   }
   ```

3. Register it in both catalogs. Paths resolve from the repository root.

   `.claude-plugin/marketplace.json`

   ```json
   {
     "name": "example-kit",
     "source": "./plugins/example-kit",
     "description": "One line for the plugin list.",
     "category": "productivity"
   }
   ```

   `.agents/plugins/marketplace.json`

   ```json
   {
     "name": "example-kit",
     "source": { "source": "local", "path": "./plugins/example-kit" },
     "policy": { "installation": "AVAILABLE", "authentication": "ON_INSTALL" },
     "category": "Productivity"
   }
   ```

4. Add a README section with a skills table and the install commands for `example-kit@gbrosgames-plugins`.

`tests/catalog.py` finds the plugin from its folder, so it needs no test changes. Add a test only for code the plugin ships.

## Change a plugin

Raise `version` in both manifests whenever anything under `plugins/<name>/` changes. Claude Code users receive an update only when the version changes.

| Bump | When |
| --- | --- |
| Patch | Wording or bug fix, same skills |
| Minor | New skill or capability |
| Major | A skill is renamed or removed, or its output format breaks |

Do not put a version in the marketplace catalogs. Do not rename a plugin; that breaks existing installs.

## Check and release

Commit, then run from the repository root with Python 3.10+:

```sh
python tests/catalog.py --base origin/main
python tests/smoke.py
python tests/gates.py
claude plugin validate --strict .
claude plugin validate --strict ./plugins/<name>
```

The README lists the other checks, which need Codex, a browser or private production tools.

Open a pull request. Merging to `main` is the release, because both clients install from it.
