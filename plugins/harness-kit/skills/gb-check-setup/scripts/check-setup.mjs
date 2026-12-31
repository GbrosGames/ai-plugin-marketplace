#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CONFIG_PATH = ".ai/meta/harness.json";
const CODEX_DEFAULT_LIMIT = 32768;
const CLAUDE_AGENTS_FILE_VERSION = "2.1.277";
const WINDOWS = process.platform === "win32";
const SAFE_TOKEN = /^[\w@.,:=+/\\ -]+$/;
const USAGE = "Usage: check-setup.mjs [--root <path>] [--json]\nExit codes: 0 ready, 1 not ready, 2 could not run";

function run(command, args) {
  if (![command, ...args].every((token) => SAFE_TOKEN.test(token))) return { found: false, text: "command contains characters that are not allowed" };
  const quoted = WINDOWS ? [command, ...args].map((token) => (token.includes(" ") ? `"${token}"` : token)) : [command, ...args];
  const result = spawnSync(quoted[0], quoted.slice(1), { encoding: "utf8", timeout: 20000, shell: WINDOWS, stdio: ["ignore", "pipe", "pipe"] });
  const text = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
  return { found: !result.error && result.status === 0, text: result.error ? result.error.code ?? result.error.message : text };
}

function onPath(command) {
  if (path.isAbsolute(command)) return fs.existsSync(command);
  const extensions = WINDOWS ? ["", ...(process.env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";")] : [""];
  return (process.env.PATH ?? "").split(path.delimiter).some((folder) => extensions.some((extension) => {
    const candidate = path.join(folder, command + extension);
    return fs.existsSync(candidate) && fs.statSync(candidate).isFile();
  }));
}

function versionIn(text) { return text.match(/\d+(?:\.\d+)+/)?.[0] ?? null; }

function compareVersions(left, right) {
  const a = left.split(".").map(Number);
  const b = right.split(".").map(Number);
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference) return Math.sign(difference);
  }
  return 0;
}

function readText(file) { return fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n"); }

function readJson(file) { return fs.existsSync(file) ? JSON.parse(readText(file)) : null; }

function createReport() {
  const checks = [];
  const add = (area, name, state, detail, fix) => checks.push({ area, name, state, detail, ...(fix && state !== "ok" ? { fix } : {}) });
  return { checks, add };
}

function checkTool(root, tool, report) {
  const missingState = tool.required === false ? "optional" : "fail";
  if (!Array.isArray(tool.command) || tool.command.length === 0) { report.add("tools", tool.name ?? "unnamed", "fail", "no command in the tool list", `fix ${CONFIG_PATH}`); return; }
  const result = run(tool.command[0], tool.command.slice(1));
  if (!result.found) { report.add("tools", tool.name, missingState, `not found or failed: ${result.text.split("\n")[0]}`, tool.install); return; }
  const version = versionIn(result.text);
  let expected = tool.minVersion;
  let exact = false;
  if (tool.matchVersion) {
    const file = path.resolve(root, tool.matchVersion.file);
    const match = fs.existsSync(file) ? readText(file).match(new RegExp(tool.matchVersion.pattern)) : null;
    if (!match?.[1]) { report.add("tools", tool.name, "fail", `cannot read the expected version from ${tool.matchVersion.file}`, `fix matchVersion in ${CONFIG_PATH}`); return; }
    expected = match[1];
    exact = tool.matchVersion.atLeast !== true;
  }
  if (!expected) { report.add("tools", tool.name, "ok", version ?? "found"); return; }
  if (!version) { report.add("tools", tool.name, "unknown", `found, but its version could not be read; expected ${expected}`, tool.install); return; }
  const order = compareVersions(version, expected);
  const good = exact ? order === 0 : order >= 0;
  report.add("tools", tool.name, good ? "ok" : missingState, `${version}, expected ${exact ? "exactly" : "at least"} ${expected}`, tool.install);
}

function checkGit(root, report) {
  const version = run("git", ["--version"]);
  report.add("tools", "git", version.found ? "ok" : "fail", versionIn(version.text) ?? version.text, "install Git");
  const attributes = path.join(root, ".gitattributes");
  if (fs.existsSync(attributes) && /filter=lfs/.test(readText(attributes))) {
    const lfs = run("git", ["lfs", "version"]);
    report.add("tools", "git lfs", lfs.found ? "ok" : "fail", lfs.found ? versionIn(lfs.text) ?? "found" : "this repository stores files in Git LFS", "install Git LFS, then run: git lfs install && git lfs pull");
  }
  if (WINDOWS) {
    const longPaths = spawnSync("git", ["-C", root, "config", "core.longpaths"], { encoding: "utf8" }).stdout?.trim();
    report.add("machine", "long paths", longPaths === "true" ? "ok" : "warn", longPaths === "true" ? "enabled in Git" : "not enabled in Git", "git config --global core.longpaths true");
  }
}

function unityFolders(version) {
  const home = os.homedir();
  const roots = WINDOWS ? [path.join(process.env.ProgramFiles ?? "C:/Program Files", "Unity/Hub/Editor")]
    : process.platform === "darwin" ? ["/Applications/Unity/Hub/Editor"] : [path.join(home, "Unity/Hub/Editor")];
  const hubData = WINDOWS ? path.join(process.env.APPDATA ?? home, "UnityHub") : process.platform === "darwin" ? path.join(home, "Library/Application Support/UnityHub") : path.join(home, ".config/UnityHub");
  const secondary = path.join(hubData, "secondaryInstallPath.json");
  if (fs.existsSync(secondary)) { const extra = JSON.parse(readText(secondary)); if (extra) roots.push(extra); }
  return roots.map((folder) => path.join(folder, version));
}

function checkStack(root, report) {
  const unity = path.join(root, "ProjectSettings/ProjectVersion.txt");
  if (fs.existsSync(unity)) {
    const version = readText(unity).match(/m_EditorVersion:\s*(\S+)/)?.[1];
    if (version) report.add("project", "Unity Editor", unityFolders(version).some((folder) => fs.existsSync(folder)) ? "ok" : "fail", version, `install ${version} with Unity Hub or the Unity CLI`);
  }
  checkNode(root, report);
  const globalJson = readJson(path.join(root, "global.json"));
  const sdk = globalJson?.sdk?.version;
  if (sdk) {
    const result = spawnSync("dotnet", ["--version"], { cwd: root, encoding: "utf8" });
    report.add("project", ".NET SDK", !result.error && result.status === 0 ? "ok" : "fail", !result.error && result.status === 0 ? `${result.stdout.trim()} satisfies global.json (${sdk})` : `global.json asks for ${sdk}`, `install .NET SDK ${sdk}`);
  } else if (!fs.existsSync(unity)) checkTargetFrameworks(root, report);
}

function checkNode(root, report) {
  const range = readJson(path.join(root, "package.json"))?.engines?.node;
  if (!range) return;
  const minimum = range.trim().match(/^(?:>=|\^|~)?\s*v?(\d+(?:\.\d+)*)(?:\.x)?$/)?.[1];
  if (!minimum) { report.add("project", "Node.js for package.json", "unknown", `${process.versions.node}; compare it with engines.node: ${range}`); return; }
  report.add("project", "Node.js for package.json", compareVersions(process.versions.node, minimum) >= 0 ? "ok" : "fail", `${process.versions.node}, package.json asks for ${range}`, `install Node.js ${minimum} or later`);
}

function checkTargetFrameworks(root, report) {
  const listed = spawnSync("git", ["-C", root, "ls-files", "*.csproj", "*.fsproj", "*Directory.Build.props"], { encoding: "utf8" }).stdout ?? "";
  const majors = listed.split("\n").filter((file) => file && fs.existsSync(path.join(root, file)))
    .flatMap((file) => [...readText(path.join(root, file)).matchAll(/<TargetFrameworks?[^>]*>([^<]*)</g)])
    .flatMap((match) => [...match[1].matchAll(/net(\d+)\.0/g)]).map((match) => Number(match[1])).filter((major) => major >= 5);
  if (!majors.length) return;
  const wanted = Math.max(...majors);
  const sdks = run("dotnet", ["--list-sdks"]);
  const installed = [...sdks.text.matchAll(/^(\d+)\.\d+\.\S+/gm)].map((match) => match[0]);
  const good = sdks.found && installed.some((version) => Number(version.split(".")[0]) >= wanted);
  report.add("project", ".NET SDK", good ? "ok" : "fail", `projects target up to net${wanted}.0; installed SDKs: ${installed.join(", ") || "none"}`, `install .NET SDK ${wanted}`);
}

function codexLimit(file) {
  if (!fs.existsSync(file)) return null;
  const match = readText(file).split(/^\s*\[/m)[0].match(/^\s*project_doc_max_bytes\s*=\s*([\d_]+)/m);
  return match ? Number(match[1].replaceAll("_", "")) : null;
}

function isCodexTrusted(home, root) {
  const file = path.join(home, "config.toml");
  if (!fs.existsSync(file)) return false;
  const normalize = (value) => { const slashed = value.replaceAll("\\\\", "\\").replaceAll("\\", "/").replace(/^\/\/\?\//, "").replace(/\/$/, ""); return WINDOWS ? slashed.toLowerCase() : slashed; };
  const pattern = /^\s*\[projects\.(?:"([^"]+)"|'([^']+)')\]\s*\n((?:(?!\s*\[).*(?:\n|$))*)/gm;
  for (const match of readText(file).matchAll(pattern)) {
    if (normalize(match[1] ?? match[2]) === normalize(root) && /^\s*trust_level\s*=\s*["']trusted["']/m.test(match[3])) return true;
  }
  return false;
}

function checkAgents(root, config, report) {
  const agents = config.agents ?? [];
  const definitions = { claude: ["Claude Code", "claude"], codex: ["Codex", "codex"], antigravity: ["Antigravity CLI", "agy"], copilot: ["Copilot CLI", "copilot"] };
  const available = [];
  for (const agent of agents) {
    const definition = definitions[agent];
    if (!definition) { report.add("agents", agent, "unknown", "this check does not know the tool"); continue; }
    const result = run(definition[1], ["--version"]);
    if (!result.found) { report.add("agents", definition[0], "optional", "command not found; needed only if you use this tool, and desktop or editor versions are not visible here"); continue; }
    available.push(agent);
    const version = versionIn(result.text) ?? "found";
    const needsNew = agent === "claude" && !fs.existsSync(path.join(root, "CLAUDE.md")) && !fs.existsSync(path.join(root, ".claude/CLAUDE.md"));
    const old = needsNew && versionIn(version) && compareVersions(version, CLAUDE_AGENTS_FILE_VERSION) < 0;
    report.add("agents", definition[0], old ? "fail" : "ok", old ? `${version} cannot read AGENTS.md; ${CLAUDE_AGENTS_FILE_VERSION} or later is needed` : version, "claude update");
  }
  if (agents.length && !available.length) report.add("agents", "any agent tool", "warn", `none of the listed command line tools were found: ${agents.join(", ")}`);
  if (!available.includes("codex")) return;
  const home = process.env.CODEX_HOME ?? path.join(os.homedir(), ".codex");
  const projectLimit = codexLimit(path.join(root, ".codex/config.toml"));
  if (projectLimit === null) return;
  const personal = codexLimit(path.join(home, "config.toml")) ?? CODEX_DEFAULT_LIMIT;
  const trusted = isCodexTrusted(home, root);
  report.add("agents", "Codex instruction limit", trusted || personal >= projectLimit ? "ok" : "fail", trusted ? `${projectLimit} bytes from this repository` : `this folder is not trusted in Codex, so the limit stays at ${personal} instead of ${projectLimit}`, "open the repository in Codex once and accept the trust prompt");
}

function checkConnections(root, report) {
  const servers = readJson(path.join(root, ".mcp.json"))?.mcpServers ?? {};
  for (const [name, server] of Object.entries(servers)) {
    if (!server.command) { report.add("connections", name, "unknown", "remote server; sign in from the agent tool to check it"); continue; }
    const tokens = [server.command, ...(server.args ?? [])];
    const unresolved = tokens.find((token) => /\$\{[^}]+\}/.test(token) && !process.env[token.match(/\$\{([^}:]+)/)[1]] && !/:-/.test(token));
    const missing = tokens.slice(1).find((token) => (path.isAbsolute(token) || /^[A-Za-z]:[\\/]/.test(token)) && !fs.existsSync(token));
    if (unresolved) report.add("connections", name, "fail", `environment variable is not set: ${unresolved}`, "set the variable for your user account");
    else if (!onPath(server.command)) report.add("connections", name, "fail", `command not found: ${server.command}`, "install the server's command");
    else if (missing) report.add("connections", name, "fail", `path does not exist on this machine: ${missing}`, "replace the fixed path in .mcp.json with an environment variable");
    else report.add("connections", name, "ok", "command and paths exist; the server was not started");
  }
}

function checkRepository(root, config, report) {
  for (const relative of config.requiredFiles ?? []) report.add("repository", relative, fs.existsSync(path.join(root, relative)) ? "ok" : "fail", fs.existsSync(path.join(root, relative)) ? "present" : "missing", "see the project's setup guide");
  const source = path.join(root, config.skillSource ?? ".agents/skills");
  if (!fs.existsSync(source)) return;
  const names = new Set(fs.readdirSync(source));
  const home = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude");
  const installed = readJson(path.join(home, "plugins/installed_plugins.json"))?.plugins ?? {};
  const enabled = Object.assign({}, ...[path.join(home, "settings.json"), path.join(root, ".claude/settings.json"), path.join(root, ".claude/settings.local.json")].map((file) => readJson(file)?.enabledPlugins ?? {}));
  for (const [plugin, entries] of Object.entries(installed)) {
    if (enabled[plugin] === false) continue;
    for (const entry of [entries].flat()) {
      const folder = path.join(entry.installPath ?? "", "skills");
      if (!entry.installPath || !fs.existsSync(folder)) continue;
      const twice = fs.readdirSync(folder).filter((name) => names.has(name));
      if (twice.length) report.add("repository", `plugin ${plugin}`, "warn", `loads skills that this repository already holds: ${twice.join(", ")}`, `claude plugin disable ${plugin} --scope local`);
    }
  }
  for (const name of [...names].filter((candidate) => fs.existsSync(path.join(home, "skills", candidate, "SKILL.md")))) report.add("repository", `personal skill ${name}`, "warn", "your personal copy replaces the repository's version in Claude Code", "rename or remove your personal copy");
}

function main() {
  const argv = process.argv.slice(2);
  let root = process.cwd();
  let json = false;
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] === "--json") json = true;
    else if (argv[index] === "--root" && argv[index + 1]) root = path.resolve(argv[++index]);
    else { console.error(USAGE); return 2; }
  }
  const top = spawnSync("git", ["-C", root, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
  if (top.status === 0) root = path.resolve(top.stdout.trim());
  const config = readJson(path.join(root, CONFIG_PATH));
  const report = createReport();
  checkGit(root, report);
  report.add("tools", "node", Number(process.versions.node.split(".")[0]) >= 18 ? "ok" : "fail", process.versions.node, "install Node.js 18 or later");
  checkStack(root, report);
  for (const tool of config?.tools ?? []) checkTool(root, tool, report);
  checkAgents(root, config ?? {}, report);
  checkConnections(root, report);
  checkRepository(root, config ?? {}, report);
  if (!config) report.add("repository", CONFIG_PATH, "warn", "missing, so only general checks ran", "set up the harness first");
  const failed = report.checks.filter((check) => check.state === "fail");
  const ready = failed.length === 0;
  if (json) console.log(JSON.stringify({ root, ready, checks: report.checks }, null, 2));
  else {
    for (const check of report.checks) console.log(`${check.state.toUpperCase().padEnd(9)}[${check.area}] ${check.name}: ${check.detail}${check.fix ? `. Fix: ${check.fix}` : ""}`);
    const agentOnly = failed.filter((check) => ["agents", "connections"].includes(check.area)).length;
    console.log(ready ? "READY" : `NOT READY: ${failed.length - agentOnly} item(s) for build and test, ${agentOnly} for agent tools`);
  }
  return ready ? 0 : 1;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(error instanceof SyntaxError ? `Invalid JSON: ${error.message}` : error.stack);
  process.exitCode = 2;
}
