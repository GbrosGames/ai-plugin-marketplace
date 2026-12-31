"""Check every plugin on disk against its manifests, both catalogs and the README. Offline.

Pass --base COMMIT to also require a higher version for each plugin changed since COMMIT.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

CATALOGS = {"claude": ".claude-plugin", "codex": ".agents/plugins"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def version(manifest):
    match = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)", str(manifest.get("version")))
    return tuple(map(int, match.groups())) if match else None


def frontmatter(path):
    match = re.match(r"---\n(.*?)\n---(?:\n|$)", path.read_text(encoding="utf-8-sig"), re.S)
    pairs = re.findall(r"^([\w-]+):[ \t]*(.*)$", match[1] if match else "", re.M)
    return {key: value.strip().strip("\"'") for key, value in pairs}


def git(root, *args):
    return subprocess.run(["git", "-C", str(root), *args], capture_output=True,
                          text=True, encoding="utf8")


def check_catalogs(root, folders):
    for client, location in CATALOGS.items():
        entries = read(root / location / "marketplace.json")["plugins"]
        names = [entry["name"] for entry in entries]
        for name in sorted({n for n in names if names.count(n) > 1}):
            yield f"{name}: listed more than once in the {client} catalog"
        for name in sorted(folders - set(names)):
            yield f"{name}: not registered in {location}/marketplace.json"
        for name in sorted(set(names) - folders):
            yield f"{name}: in {location}/marketplace.json but plugins/{name} does not exist"
        for entry in entries:
            source = entry["source"]
            path = source if client == "claude" else source.get("path")
            if path != f"./plugins/{entry['name']}":
                yield f"{entry['name']}: {client} catalog source is {path}"


def check_plugin(folder, readme, marketplace):
    name = folder.name
    manifests = {}
    for client in CATALOGS:
        path = folder / f".{client}-plugin/plugin.json"
        if path.is_file():
            manifests[client] = read(path)
        else:
            yield f"{name}: missing .{client}-plugin/plugin.json"
    for client, manifest in manifests.items():
        if manifest.get("name") != name:
            yield f"{name}: {client} manifest name is {manifest.get('name')}"
        if not version(manifest):
            yield f"{name}: {client} manifest version must look like 1.2.3"
        if not manifest.get("description"):
            yield f"{name}: {client} manifest has no description"
    if len(manifests) == 2:
        for field in ("version", "description"):
            if manifests["claude"].get(field) != manifests["codex"].get(field):
                yield f"{name}: Claude and Codex manifests disagree on {field}"
    if f"{name}@{marketplace}" not in readme:
        yield f"{name}: README has no install command for {name}@{marketplace}"

    skills = [path for path in (folder / "skills").glob("*") if path.is_dir()]
    if not skills:
        yield f"{name}: no skills"
    for skill in skills:
        if not (skill / "SKILL.md").is_file():
            yield f"{name}: skills/{skill.name} has no SKILL.md"
            continue
        fields = frontmatter(skill / "SKILL.md")
        if fields.get("name") != skill.name:
            yield f"{name}: skills/{skill.name} is named {fields.get('name')} in SKILL.md"
        if not fields.get("description"):
            yield f"{name}: skills/{skill.name} has no description"

    for doc in folder.rglob("*.md"):
        # Links inside code are examples.
        text = re.sub(r"```.*?```|`[^`\n]*`", "", doc.read_text(encoding="utf8"), flags=re.S)
        for link in re.findall(r"\]\(([^)\s]+)\)", text):
            target = link.split("#")[0]
            if target and not re.match(r"[a-z]+:", target) and not (doc.parent / target).exists():
                yield f"{name}: broken link {link} in {doc.relative_to(folder).as_posix()}"


def check_bump(root, name, base):
    """A plugin whose committed files changed needs a higher version, or users keep the old copy."""
    old = git(root, "show", f"{base}:plugins/{name}/.claude-plugin/plugin.json")
    if old.returncode:
        return  # New plugin
    if not git(root, "diff", "--name-only", base, "--", f"plugins/{name}").stdout:
        return
    path = root / "plugins" / name / ".claude-plugin/plugin.json"
    before, now = version(json.loads(old.stdout)), version(read(path)) if path.is_file() else None
    if before and now and now <= before:
        yield f"{name}: changed since {base} but its version is still {'.'.join(map(str, now))}"


def check(root, base=None):
    folders = {path.name for path in (root / "plugins").iterdir() if path.is_dir()}
    marketplace = read(root / ".claude-plugin/marketplace.json")["name"]
    readme = (root / "README.md").read_text(encoding="utf8")
    problems = list(check_catalogs(root, folders))
    if base and git(root, "rev-parse", "--verify", "--quiet", base + "^{commit}").returncode:
        problems.append(f"Unknown base commit {base}")
        base = None
    for name in sorted(folders):
        problems += check_plugin(root / "plugins" / name, readme, marketplace)
        if base:
            problems += check_bump(root, name, base)
    return sorted(folders), problems


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--base", help="commit to compare plugin versions with")
    cli.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    args = cli.parse_args()
    names, found = check(args.root.resolve(), args.base)
    if found:
        sys.exit("\n".join(found))
    print("Catalog checks passed for " + ", ".join(names))
