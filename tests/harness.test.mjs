import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const skills = path.join(path.dirname(fileURLToPath(import.meta.url)), "../plugins/harness-kit/skills");
const syncScript = path.join(skills, "gb-sync-harness/scripts/sync-harness.mjs");
const setupScript = path.join(skills, "gb-check-setup/scripts/check-setup.mjs");
const templates = path.join(skills, "gb-setup-harness/assets");
const created = [];

after(() => created.forEach((folder) => fs.rmSync(folder, { recursive: true, force: true })));

function temporaryFolder() {
  const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "harness kit ")));
  created.push(folder);
  return folder;
}

function write(root, relative, text) {
  fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
  fs.writeFileSync(path.join(root, relative), text);
}

function read(root, relative) { return fs.readFileSync(path.join(root, relative), "utf8"); }

function commit(root) {
  execFileSync("git", ["-C", root, "add", "-A"]);
  execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "x"]);
}

function repository({ harness = true } = {}) {
  const root = temporaryFolder();
  execFileSync("git", ["init", "-q", root]);
  execFileSync("git", ["-C", root, "config", "core.autocrlf", "false"]);
  if (harness) {
    fs.cpSync(path.join(templates, "ai"), path.join(root, ".ai"), { recursive: true });
    write(root, "AGENTS.md", "# Demo\n");
    write(root, ".agents/skills/alpha/SKILL.md", "one\n");
    assert.equal(sync(root, "apply").status, 0);
    commit(root);
  }
  return root;
}

function sync(root, ...args) {
  const result = spawnSync(process.execPath, [syncScript, ...args, "--root", root, "--json"], { encoding: "utf8" });
  return { status: result.status, error: result.stderr, report: result.stdout ? JSON.parse(result.stdout) : null };
}

function setup(root, environment = {}) {
  const home = temporaryFolder();
  const result = spawnSync(process.execPath, [setupScript, "--root", root, "--json"], { encoding: "utf8", env: { ...process.env, CODEX_HOME: home, CLAUDE_CONFIG_DIR: home, ...environment } });
  return { status: result.status, checks: result.stdout ? JSON.parse(result.stdout).checks : [], error: result.stderr };
}

function states(result) { return result.report.problems.map((problem) => `${problem.item}: ${problem.state}`); }

test("template is in step after the first apply", () => {
  const root = repository();
  const result = sync(root, "check");
  assert.equal(result.status, 0, JSON.stringify(result.report));
  assert.equal(read(root, ".github/copilot-instructions.md"), "# Demo\n");
  assert.match(read(root, ".codex/config.toml"), /^project_doc_max_bytes = 131072$/m);
});

test("no settings: reports and changes nothing", () => {
  const root = repository({ harness: false });
  write(root, "CLAUDE.md", "rules\n");
  const result = sync(root, "apply");
  assert.equal(result.status, 2);
  assert.deepEqual(result.report.discovered.instructionFiles, ["CLAUDE.md"]);
  assert.deepEqual(fs.readdirSync(root).sort(), [".git", "CLAUDE.md"]);
});

test("copy behind the source is updated", () => {
  const root = repository();
  write(root, ".agents/skills/alpha/SKILL.md", "two\n");
  write(root, "AGENTS.md", "# Demo two\n");
  assert.deepEqual(states(sync(root, "check")), [".claude/skills/alpha: behind", ".github/copilot-instructions.md: behind"]);
  assert.equal(sync(root, "apply").status, 0);
  assert.equal(read(root, ".claude/skills/alpha/SKILL.md"), "two\n");
});

test("edited copies are never overwritten without force", () => {
  const root = repository();
  write(root, ".claude/skills/alpha/SKILL.md", "edited copy\n");
  write(root, ".github/copilot-instructions.md", "edited copy\n");
  assert.deepEqual(states(sync(root, "apply")), [".claude/skills/alpha: ahead", ".github/copilot-instructions.md: edited by hand"]);
  assert.equal(read(root, ".claude/skills/alpha/SKILL.md"), "edited copy\n");
  assert.equal(read(root, ".github/copilot-instructions.md"), "edited copy\n");
  write(root, ".agents/skills/alpha/SKILL.md", "edited source\n");
  assert.ok(states(sync(root, "apply")).includes(".claude/skills/alpha: diverged"));
  sync(root, "apply", "--force", "alpha");
  assert.equal(read(root, ".claude/skills/alpha/SKILL.md"), "edited source\n");
});

test("an edited instruction copy is replaced only by name", () => {
  const root = repository();
  write(root, ".github/copilot-instructions.md", "edited copy\n");
  assert.equal(sync(root, "apply", "--force", ".github/copilot-instructions.md").status, 0);
  assert.equal(read(root, ".github/copilot-instructions.md"), "# Demo\n");
});

test("copy without source is deleted only on request", () => {
  const root = repository();
  write(root, ".claude/skills/orphan/SKILL.md", "x\n");
  assert.deepEqual(states(sync(root, "apply")), [".claude/skills/orphan: no source"]);
  assert.equal(sync(root, "apply", "--prune", "orphan").status, 0);
  assert.ok(!fs.existsSync(path.join(root, ".claude/skills/orphan")));
});

test("empty source never wipes the copies", () => {
  const root = repository();
  fs.rmSync(path.join(root, ".agents"), { recursive: true });
  assert.equal(sync(root, "apply", "--prune", "alpha").status, 2);
  assert.ok(fs.existsSync(path.join(root, ".claude/skills/alpha/SKILL.md")));
});

test("line endings alone are not a difference", () => {
  const root = repository();
  write(root, ".claude/skills/alpha/SKILL.md", "one\r\n");
  write(root, ".github/copilot-instructions.md", "# Demo\r\n");
  assert.equal(sync(root, "check").status, 0);
});

test("paths outside the repository are refused", () => {
  const root = repository();
  const settings = JSON.parse(read(root, ".ai/meta/harness.json"));
  write(root, ".ai/meta/harness.json", JSON.stringify({ ...settings, skillCopies: ["../elsewhere"] }));
  const result = sync(root, "apply");
  assert.equal(result.status, 2);
  assert.match(result.error, /leaves the repository/);
});

test("CLAUDE.md hides AGENTS.md unless it imports it", () => {
  const root = repository();
  write(root, "CLAUDE.md", "own rules\n");
  assert.deepEqual(states(sync(root, "check")), ["CLAUDE.md: hides AGENTS.md"]);
  write(root, "CLAUDE.md", "@AGENTS.md\n");
  assert.equal(sync(root, "check").status, 0);
});

test("Codex limit keeps other settings and counts parent files", () => {
  const root = repository();
  write(root, ".codex/config.toml", "model = \"x\"\n\n[features]\nproject_doc_max_bytes = 5\n");
  assert.equal(sync(root, "apply").status, 0);
  const text = read(root, ".codex/config.toml");
  assert.match(text, /^project_doc_max_bytes = 131072\nmodel = "x"/);
  assert.match(text, /\[features\]\nproject_doc_max_bytes = 5/);
  write(root, "AGENTS.md", "a".repeat(70000));
  write(root, "src/deep/AGENTS.md", "b".repeat(70000));
  sync(root, "apply");
  assert.deepEqual(states(sync(root, "check")), ["src/deep/AGENTS.md: 140000 bytes with parent files, limit 131072"]);
});

test("stale paths and unlisted files are marked for review", () => {
  const root = repository();
  write(root, "src/real.txt", "x");
  write(root, "AGENTS.md", "See `src/real.txt`, `src/gone.txt`, `and/or` and [guide](docs/gone.md).\n```\n`src/fenced.txt`\n```\n");
  write(root, ".ai/api/thing.md", "x\n");
  sync(root, "apply");
  write(root, "tools/env.js", "x");
  fs.appendFileSync(path.join(root, "AGENTS.md"), "Loads `tools/env`.\n");
  const { claims } = sync(root, "check").report;
  assert.equal(claims.length, 3, claims.join("\n"));
  assert.ok(claims.some((claim) => claim.includes("src/gone.txt")) && claims.some((claim) => claim.includes("docs/gone.md")) && claims.some((claim) => claim.includes("api/thing.md")));
});

test("lock file names an absent skill", () => {
  const root = repository();
  write(root, "skills-lock.json", JSON.stringify({ version: 2, skills: { alpha: {}, beta: {} } }));
  assert.deepEqual(states(sync(root, "check")), ["beta: listed but not installed"]);
});

function withSettings(changes) {
  const root = repository();
  const settings = JSON.parse(read(root, ".ai/meta/harness.json"));
  write(root, ".ai/meta/harness.json", JSON.stringify({ ...settings, agents: [], ...changes }));
  return root;
}

function stateOf(result, name) { return result.checks.find((check) => check.name === name)?.state; }

test("machine check: versions, optional tools and matching files", () => {
  const node = process.versions.node;
  const root = withSettings({ tools: [
    { name: "enough", command: [process.execPath, "--version"], minVersion: "18.0" },
    { name: "too old", command: [process.execPath, "--version"], minVersion: "999.0", install: "upgrade" },
    { name: "absent", command: ["no-such-tool-here", "--version"] },
    { name: "absent optional", command: ["no-such-tool-here", "--version"], required: false },
    { name: "exact", command: [process.execPath, "--version"], matchVersion: { file: ".nvmrc", pattern: "([0-9.]+)" } },
    { name: "unsafe", command: ["node", "--version; echo hacked"] },
  ] });
  write(root, ".nvmrc", `v${node}\n`);
  const result = setup(root);
  assert.equal(result.status, 1);
  assert.deepEqual(["enough", "too old", "absent", "absent optional", "exact", "unsafe"].map((name) => stateOf(result, name)), ["ok", "fail", "fail", "optional", "ok", "fail"]);
});

test("machine check: ready when everything is there", () => {
  const result = setup(withSettings({ tools: [{ name: "Node", command: [process.execPath, "--version"] }] }));
  assert.equal(result.status, 0, JSON.stringify(result.checks));
});

test("machine check: server paths and variables", () => {
  const root = withSettings({});
  write(root, ".mcp.json", JSON.stringify({ mcpServers: {
    good: { command: "node", args: ["server.js"] },
    moved: { command: "node", args: ["/no/such/path/server.js"] },
    unset: { command: "node", args: ["${SURELY_NOT_SET_HERE}/x"] },
    remote: { type: "http", url: "https://example.com" },
  } }));
  const result = setup(root);
  assert.deepEqual(["good", "moved", "unset", "remote"].map((name) => stateOf(result, name)), ["ok", "fail", "fail", "unknown"]);
});

test("machine check: Unity version and duplicate skills", () => {
  const root = withSettings({});
  write(root, "ProjectSettings/ProjectVersion.txt", "m_EditorVersion: 1.2.3f4\n");
  const home = temporaryFolder();
  write(home, "plugin/skills/alpha/SKILL.md", "x");
  write(home, "plugins/installed_plugins.json", JSON.stringify({ plugins: { "kit@market": [{ installPath: path.join(home, "plugin") }] } }));
  const result = setup(root, { CLAUDE_CONFIG_DIR: home });
  assert.equal(stateOf(result, "Unity Editor"), "fail");
  assert.equal(stateOf(result, "plugin kit@market"), "warn");
  write(root, ".claude/settings.local.json", JSON.stringify({ enabledPlugins: { "kit@market": false } }));
  assert.equal(stateOf(setup(root, { CLAUDE_CONFIG_DIR: home }), "plugin kit@market"), undefined);
});

test("machine check: Codex limit needs a trusted folder", { skip: process.platform === "win32" }, () => {
  const root = withSettings({ agents: ["codex"] });
  const bin = temporaryFolder();
  fs.writeFileSync(path.join(bin, "codex"), "#!/bin/sh\necho codex-cli 1.0.0\n", { mode: 0o755 });
  const home = temporaryFolder();
  const environment = { PATH: `${bin}${path.delimiter}${process.env.PATH}`, CODEX_HOME: home };
  assert.equal(stateOf(setup(root, environment), "Codex instruction limit"), "fail");
  write(home, "config.toml", `[projects."/other"]\ntrust_level = "trusted"\n\n[projects."${root}"]\ntrust_level = "untrusted"\n`);
  assert.equal(stateOf(setup(root, environment), "Codex instruction limit"), "fail");
  write(home, "config.toml", `[projects."/other"]\ntrust_level = "untrusted"\n\n[projects."${root}"]\ntrust_level = "trusted"\n`);
  assert.equal(stateOf(setup(root, environment), "Codex instruction limit"), "ok");
});

test("machine check: needs come from project files", () => {
  const root = withSettings({ tools: [{ name: "from file", command: [process.execPath, "--version"], matchVersion: { file: "package.json", pattern: "([0-9.]+)", atLeast: true } }] });
  write(root, "package.json", JSON.stringify({ engines: { node: ">=18" } }));
  write(root, "src/App.csproj", "<Project><PropertyGroup><TargetFrameworks>net99.0;netstandard2.0</TargetFrameworks></PropertyGroup></Project>");
  commit(root);
  const result = setup(root);
  assert.deepEqual(["from file", "Node.js for package.json", ".NET SDK"].map((name) => stateOf(result, name)), ["ok", "ok", "fail"]);
  write(root, "package.json", JSON.stringify({ engines: { node: ">=999" } }));
  assert.equal(stateOf(setup(root), "Node.js for package.json"), "fail");
});
