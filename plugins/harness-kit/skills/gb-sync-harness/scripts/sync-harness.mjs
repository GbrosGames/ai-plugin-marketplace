#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const CONFIG_PATH = ".ai/meta/harness.json";
const CODEX_CONFIG_PATH = ".codex/config.toml";
const CODEX_DEFAULT_LIMIT = 32768;
const HISTORY_DEPTH = 50;
const ROOT_LINE_TARGET = 200;
const SKILL_FOLDERS = [".agents/skills", ".claude/skills", ".codex/skills", ".gemini/skills", ".github/skills", ".cursor/skills"];
const INSTRUCTION_FILES = ["AGENTS.md", "CLAUDE.md", ".claude/CLAUDE.md", "GEMINI.md", ".gemini/GEMINI.md", ".github/copilot-instructions.md"];
const USAGE = `Usage: sync-harness.mjs <check|apply> [options]
  --root <path>          repository to work on (default: current folder)
  --json                 print the report as JSON
  --force <name>         with apply: overwrite this skill copy or instruction file, even if edited (repeatable)
  --prune <skill>        with apply: delete a copy that has no source (repeatable)
Exit codes: 0 in step, 1 differences found, 2 could not run`;

class UsageError extends Error {}

function parseArguments(argv) {
  const options = { command: argv[0], root: process.cwd(), json: false, force: new Set(), prune: new Set() };
  if (!["check", "apply"].includes(options.command)) throw new UsageError(USAGE);
  for (let index = 1; index < argv.length; index++) {
    const name = argv[index];
    if (name === "--json") { options.json = true; continue; }
    const value = argv[++index];
    if (value === undefined) throw new UsageError(USAGE);
    if (name === "--root") options.root = path.resolve(value);
    else if (name === "--force") options.force.add(value);
    else if (name === "--prune") options.prune.add(value);
    else throw new UsageError(USAGE);
  }
  return options;
}

function git(root, args, input) {
  try {
    return execFileSync("git", ["-C", root, ...args], { input, encoding: "utf8", stdio: ["pipe", "pipe", "ignore"], maxBuffer: 1 << 28 }).trim();
  } catch {
    return null;
  }
}

function toPosix(value) { return value.split(path.sep).join("/"); }

function insideRoot(root, relative) {
  const absolute = path.resolve(root, relative);
  const offset = path.relative(root, absolute);
  if (offset === "" || offset.startsWith("..") || path.isAbsolute(offset)) throw new UsageError(`Path in ${CONFIG_PATH} leaves the repository: ${relative}`);
  return absolute;
}

function listFiles(folder) {
  const found = [];
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) found.push(...listFiles(full));
    else if (entry.isFile()) found.push(full);
  }
  return found;
}

function listSkills(folder) {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder).filter((name) => fs.existsSync(path.join(folder, name, "SKILL.md"))).sort();
}

function normalizedHash(file) {
  const bytes = fs.readFileSync(file);
  const content = bytes.includes(0) ? bytes : Buffer.from(bytes.toString("latin1").replace(/\r\n/g, "\n"), "latin1");
  return createHash("sha1").update(`blob ${content.length}\0`).update(content).digest("hex");
}

function fingerprint(folder) {
  return listFiles(folder).map((file) => `${toPosix(path.relative(folder, file))} ${normalizedHash(file)}`).sort().join("\n");
}

function historicalFingerprints(root, relativeFolder) {
  const commits = git(root, ["log", `-${HISTORY_DEPTH}`, "--format=%H", "--", relativeFolder]);
  if (!commits) return new Set();
  const fingerprints = new Set();
  for (const commit of commits.split("\n")) {
    const tree = git(root, ["ls-tree", "-r", `${commit}:${relativeFolder}`]);
    if (!tree) continue;
    fingerprints.add(tree.split("\n").map((line) => {
      const [meta, name] = line.split("\t");
      return `${name} ${meta.split(" ")[2]}`;
    }).sort().join("\n"));
  }
  return fingerprints;
}

function compareSkill(root, sourceFolder, copyFolder, name) {
  const source = path.join(root, sourceFolder, name);
  const copy = path.join(root, copyFolder, name);
  if (!fs.existsSync(copy)) return "missing";
  if (fs.realpathSync(source) === fs.realpathSync(copy)) return "linked";
  const sourcePrint = fingerprint(source);
  const copyPrint = fingerprint(copy);
  if (sourcePrint === copyPrint) return "same";
  const copyIsOldSource = historicalFingerprints(root, `${sourceFolder}/${name}`).has(copyPrint);
  const sourceIsOldCopy = historicalFingerprints(root, `${copyFolder}/${name}`).has(sourcePrint);
  if (copyIsOldSource && !sourceIsOldCopy) return "behind";
  if (sourceIsOldCopy && !copyIsOldSource) return "ahead";
  return "diverged";
}

function replaceFolder(source, target) {
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.cpSync(source, target, { recursive: true, dereference: true });
}

function loadConfig(root) {
  const file = path.join(root, CONFIG_PATH);
  if (!fs.existsSync(file)) return null;
  const config = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  for (const key of ["instructionSource", "skillSource"]) if (!config[key]) throw new UsageError(`${CONFIG_PATH} has no "${key}"`);
  config.instructionCopies ??= [];
  config.skillCopies ??= [];
  for (const relative of [config.instructionSource, config.skillSource, ...config.instructionCopies, ...config.skillCopies]) insideRoot(root, relative);
  if (config.skillCopies.includes(config.skillSource) || config.instructionCopies.includes(config.instructionSource)) throw new UsageError(`${CONFIG_PATH} lists a source as its own copy`);
  return config;
}

function discover(root) {
  return {
    instructionFiles: INSTRUCTION_FILES.filter((file) => fs.existsSync(path.join(root, file))),
    skillFolders: SKILL_FOLDERS.filter((folder) => fs.existsSync(path.join(root, folder))).map((folder) => ({ folder, skills: listSkills(path.join(root, folder)).length })),
  };
}

function readText(file) { return fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n"); }

function repositoryFiles(root) {
  const listed = git(root, ["ls-files", "--cached", "--others", "--exclude-standard"]);
  if (listed !== null) return listed.split("\n").filter((file) => file && fs.existsSync(path.join(root, file)));
  return listFiles(root).map((file) => toPosix(path.relative(root, file))).filter((file) => !/(^|\/)(\.git|node_modules)\//.test(file));
}

function checkInstructions(root, config, options, report) {
  const source = path.join(root, config.instructionSource);
  if (!fs.existsSync(source)) throw new UsageError(`Instruction source is missing: ${config.instructionSource}`);
  const expected = readText(source);
  for (const relative of config.instructionCopies) {
    const copy = path.join(root, relative);
    const state = !fs.existsSync(copy) ? "missing" : readText(copy) === expected ? "same" : "different";
    if (state === "same") continue;
    const committed = git(root, ["log", `-${HISTORY_DEPTH}`, "--format=%H", "--", config.instructionSource]);
    const isOldSource = state === "different" && (committed ?? "").split("\n").filter(Boolean).some((commit) => git(root, ["show", `${commit}:${config.instructionSource}`]) === readText(copy).trim());
    const safe = state === "missing" || isOldSource;
    if (options.command === "apply" && (safe || options.force.has(relative))) {
      fs.mkdirSync(path.dirname(copy), { recursive: true });
      fs.writeFileSync(copy, expected);
      report.changed.push(`${relative}: updated from ${config.instructionSource}`);
    } else report.problems.push({ area: "instructions", item: relative, state: state === "missing" ? "missing" : isOldSource ? "behind" : "edited by hand", fix: safe ? "run apply" : `move the wanted lines into ${config.instructionSource}, then apply --force ${relative}` });
  }
  const lines = expected.split("\n").length;
  if (lines > ROOT_LINE_TARGET) report.notes.push(`${config.instructionSource} has ${lines} lines; the target is under ${ROOT_LINE_TARGET}`);
  for (const file of ["CLAUDE.md", ".claude/CLAUDE.md"]) {
    if (file === config.instructionSource || config.instructionCopies.includes(file) || !fs.existsSync(path.join(root, file))) continue;
    if (!/^@(\.\/|\.\.\/)?AGENTS\.md\s*$/m.test(readText(path.join(root, file)))) report.problems.push({ area: "instructions", item: file, state: "hides AGENTS.md", fix: "Claude Code reads this file instead of AGENTS.md; merge it into AGENTS.md or import AGENTS.md from it" });
  }
}

function checkSkills(root, config, options, report) {
  const sourceFolder = path.join(root, config.skillSource);
  const names = listSkills(sourceFolder);
  if (names.length === 0) {
    const copied = config.skillCopies.some((folder) => listSkills(path.join(root, folder)).length > 0);
    if (copied) throw new UsageError(`${config.skillSource} holds no skills but a copy does; nothing was changed`);
    report.notes.push(`${config.skillSource} holds no skills yet, so no skill copies were made`);
    return;
  }
  for (const folder of config.skillCopies) {
    for (const name of names) {
      const state = compareSkill(root, config.skillSource, folder, name);
      if (state === "same" || state === "linked") continue;
      const item = `${folder}/${name}`;
      const safe = state === "missing" || state === "behind" || options.force.has(name);
      if (options.command === "apply" && safe) {
        replaceFolder(path.join(sourceFolder, name), path.join(root, folder, name));
        report.changed.push(`${item}: copied from ${config.skillSource} (was ${state})`);
      } else report.problems.push({ area: "skills", item, state, fix: state === "missing" || state === "behind" ? "run apply" : `compare both; move wanted edits into ${config.skillSource}, then apply --force ${name}` });
    }
    for (const name of listSkills(path.join(root, folder)).filter((candidate) => !names.includes(candidate))) {
      const item = `${folder}/${name}`;
      if (options.command === "apply" && options.prune.has(name)) {
        fs.rmSync(path.join(root, folder, name), { recursive: true, force: true });
        report.changed.push(`${item}: deleted, no source`);
      } else report.problems.push({ area: "skills", item, state: "no source", fix: `move it to ${config.skillSource}, or apply --prune ${name}` });
    }
  }
}

function checkLock(root, config, report) {
  const file = path.join(root, "skills-lock.json");
  const present = listSkills(path.join(root, config.skillSource));
  if (!fs.existsSync(file)) return;
  const locked = Object.keys(JSON.parse(readText(file)).skills ?? {});
  for (const name of locked.filter((candidate) => !present.includes(candidate))) report.problems.push({ area: "lock file", item: name, state: "listed but not installed", fix: "npx skills install --frozen-lockfile" });
  const local = present.filter((name) => !locked.includes(name));
  if (local.length) report.notes.push(`Skills owned by this repository (not in the lock file): ${local.join(", ")}`);
}

function topLevelLimit(text) {
  const head = text.split(/^\s*\[/m)[0];
  const match = head.match(/^\s*project_doc_max_bytes\s*=\s*([\d_]+)/m);
  return match ? Number(match[1].replaceAll("_", "")) : null;
}

function withLimit(text, limit) {
  const line = `project_doc_max_bytes = ${limit}`;
  if (topLevelLimit(text) !== null) return text.replace(/^\s*project_doc_max_bytes\s*=\s*[\d_]+/m, line);
  return text ? `${line}\n${text}` : `${line}\n`;
}

function checkCodexLimit(root, config, apply, files, report) {
  const file = path.join(root, CODEX_CONFIG_PATH);
  const current = fs.existsSync(file) ? readText(file) : "";
  const wanted = config.codexInstructionLimitBytes ?? null;
  if (wanted !== null && (!Number.isInteger(wanted) || wanted <= 0)) throw new UsageError("codexInstructionLimitBytes must be a positive whole number");
  let limit = topLevelLimit(current) ?? CODEX_DEFAULT_LIMIT;
  if (wanted !== null && limit !== wanted) {
    if (apply) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, withLimit(current, wanted));
      report.changed.push(`${CODEX_CONFIG_PATH}: project_doc_max_bytes set to ${wanted}`);
      limit = wanted;
    } else report.problems.push({ area: "codex", item: CODEX_CONFIG_PATH, state: `limit is ${limit}, expected ${wanted}`, fix: "run apply" });
  }
  const agentFiles = files.filter((candidate) => path.posix.basename(candidate) === "AGENTS.md");
  const sizes = new Map(agentFiles.map((candidate) => [path.posix.dirname(candidate), fs.statSync(path.join(root, candidate)).size]));
  for (const folder of sizes.keys()) {
    let total = sizes.get(".") ?? 0;
    let current = folder;
    while (current !== ".") { total += sizes.get(current) ?? 0; current = path.posix.dirname(current); }
    if (total > limit) report.problems.push({ area: "codex", item: folder === "." ? "AGENTS.md" : `${folder}/AGENTS.md`, state: `${total} bytes with parent files, limit ${limit}`, fix: "shorten the files, or raise codexInstructionLimitBytes" });
  }
}

function checkClaims(root, config, files, report) {
  const documents = files.filter((file) => /\.md$/.test(file) && (file === config.instructionSource || file.startsWith(".ai/") || path.posix.basename(file) === "AGENTS.md"));
  const topLevel = new Set(files.map((file) => file.split("/")[0]));
  const candidates = [];
  for (const document of documents) {
    let fenced = false;
    readText(path.join(root, document)).split("\n").forEach((line, index) => {
      if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; return; }
      if (fenced) return;
      const where = `${document}:${index + 1}`;
      for (const [, target] of line.matchAll(/\]\(([^)\s]+)\)/g)) {
        if (/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(target) || /[<>{}*]/.test(target)) continue;
        const clean = decodeURIComponent(target.split("#")[0]);
        candidates.push({ where, target: clean, resolved: path.posix.normalize(path.posix.join(path.posix.dirname(document), clean)) });
      }
      for (const [, target] of line.replace(/\]\([^)]*\)/g, "]").matchAll(/`([^`\s]+\/[^`\s]*)`/g)) {
        if (/[<>{}*$|()\\:]|\.\.\./.test(target) || !topLevel.has(target.split("/")[0])) continue;
        candidates.push({ where, target, resolved: path.posix.normalize(target).replace(/\/$/, "") });
      }
    });
  }
  const isModulePath = (resolved) => path.posix.extname(resolved) === "" && files.some((file) => file.startsWith(`${resolved}.`) && !file.slice(resolved.length + 1).includes("/"));
  const missing = candidates.filter((candidate) => !candidate.resolved.startsWith("..") && !fs.existsSync(path.join(root, candidate.resolved)) && !isModulePath(candidate.resolved));
  const ignored = new Set((missing.length ? git(root, ["check-ignore", "--stdin"], missing.map((candidate) => candidate.resolved).join("\n")) ?? "" : "").split("\n"));
  for (const candidate of missing) if (!ignored.has(candidate.resolved)) report.claims.push(`${candidate.where} names ${candidate.target}, which does not exist`);
  const index = [".ai/index.md", ".ai/index.instructions.md"].find((file) => files.includes(file));
  if (!index) return;
  const indexText = readText(path.join(root, index));
  for (const file of files.filter((candidate) => candidate.startsWith(".ai/") && candidate.endsWith(".md") && candidate !== index)) {
    if (!indexText.includes(file.slice(".ai/".length))) report.claims.push(`${index} does not list ${file}`);
  }
}

function printReport(report) {
  if (report.discovered) {
    console.log(`Not set up: ${CONFIG_PATH} is missing, so the source of each copy is unknown. Nothing was changed.`);
    console.log(`Instruction files: ${report.discovered.instructionFiles.join(", ") || "none"}`);
    console.log(`Skill folders: ${report.discovered.skillFolders.map((entry) => `${entry.folder} (${entry.skills})`).join(", ") || "none"}`);
    return;
  }
  for (const change of report.changed) console.log(`CHANGED  ${change}`);
  for (const problem of report.problems) console.log(`PROBLEM  [${problem.area}] ${problem.item}: ${problem.state}. Fix: ${problem.fix}`);
  for (const claim of report.claims) console.log(`REVIEW   ${claim}`);
  for (const note of report.notes) console.log(`NOTE     ${note}`);
  console.log(`${report.problems.length} problem(s), ${report.claims.length} claim(s) to review, ${report.changed.length} change(s)`);
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  const top = git(options.root, ["rev-parse", "--show-toplevel"]);
  const root = top ? path.resolve(top) : options.root;
  const config = loadConfig(root);
  const report = { root, changed: [], problems: [], claims: [], notes: [] };
  if (!config) report.discovered = discover(root);
  else {
    const apply = options.command === "apply";
    checkSkills(root, config, options, report);
    checkInstructions(root, config, options, report);
    checkLock(root, config, report);
    const files = repositoryFiles(root);
    checkCodexLimit(root, config, apply, files, report);
    checkClaims(root, config, files, report);
  }
  if (options.json) console.log(JSON.stringify(report, null, 2));
  else printReport(report);
  if (report.discovered) return 2;
  return report.problems.length || report.claims.length ? 1 : 0;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(error instanceof UsageError || error instanceof SyntaxError ? error.message : error.stack);
  process.exitCode = 2;
}
