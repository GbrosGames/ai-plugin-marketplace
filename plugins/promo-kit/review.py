"""Local read-only review server and non-destructive editorial handoff. Python 3.10+."""
import argparse
import difflib
import hashlib
import json
import mimetypes
import os
import shutil
from fractions import Fraction
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path, PureWindowsPath
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
FIXTURE_HASHES = {
    "e97aa3ca89d38e90d3d87401b1fc27ac1b04736fc412270cc2043b4b34f05a7e",
    "b5adfc55f031762acfc1c7f2c206cc1257a2319d8171bbde71b9c2e3fd0c2d8d",
}


def review_only(row):
    return (any(row.get(k) for k in ("review", "fixture", "fixtureOnly", "reviewOnly", "previewOnly"))
            or row.get("mode") == "review" or row.get("status") in ("fixture", "review-only")
            or str(row.get("revision", "")).startswith("fixture-")
            or row.get("sha256") in FIXTURE_HASHES)


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def index(records):
    result = {}
    for row in records:
        if not row["id"] or row["id"] in result:
            raise ValueError(f"Invalid or duplicate ID {row['id']}")
        result[row["id"]] = row
    return result


def validate(seq):
    def portable(value):
        if isinstance(value, dict):
            if {"libraryRoot", "mediaRoots"} & value.keys():
                raise ValueError("Keep local settings outside the board")
            for entry in value.values():
                portable(entry)
        elif isinstance(value, list):
            for entry in value:
                portable(entry)
        elif isinstance(value, str) and (PureWindowsPath(value).is_absolute()
                                         or value.startswith(("/", "file://"))):
            raise ValueError("Use portable references in the board")

    portable(seq)
    if seq.get("version") != 1 or not index(seq["items"]):
        raise ValueError("Expected a nonempty v1 sequence")
    for item in seq["items"]:
        if (bool(item.get("asset")) == bool(item.get("motion"))
                or not all(type(item[k]) is int for k in ("startFrame", "inFrame", "outFrame"))
                or item["startFrame"] < 0 or not 0 <= item["inFrame"] < item["outFrame"]
                or Fraction(item["speed"]) <= 0):
            raise ValueError(item["id"])


def proxy_allowed(item):
    return item.get("purpose") == "technical-wall" and item.get("allowProxy") is True


def gate(state, seq):
    """Check selected uses against server records, never permissions from the board."""
    validate(seq)
    mode = state["mode"]
    if seq.get("mode", mode) != mode:
        raise ValueError("Board mode differs from project. Reconcile in a separate revision.")
    issues = list(state["blockers"])
    if review_only(seq):
        issues.append("Review-only board")
    pins = {}
    skipped = set()

    def inspect(key, info, rights=True):
        if not info or not info.get("url"):
            issues.append("Unavailable " + key)
        if not info:
            return
        if info.get("sha256"):
            pins[key] = info["sha256"]
        else:
            issues.append("Unpinned " + key)
        if rights and (info.get("approved") is not True or info.get("finishedMedia") is not True):
            issues.append("Pending approved / finishedMedia: " + key)
        if review_only(info):
            issues.append("Review only: " + key)

    for x in seq["items"]:
        if review_only(x):
            issues.append("Review-only item " + x["id"])
        key = "asset:" + x["asset"] if "asset" in x else "motion:" + x["motion"]
        info = state["sources"].get(key, {})
        if info.get("role") == "proxy" and not proxy_allowed(x):
            raise ValueError("Proxy requires technical-wall and allowProxy: " + key)
        if "motion" in x:
            style = x.get("style") or state["style"]
            inspect(key + ":" + style, info.get("previews", {}).get(style), False)
            if info.get("fixture") or info.get("reviewOnly"):
                issues.append("Review only: " + key)
        else:
            inspect(key, info)
        if x["outFrame"] > info.get("frames", x["outFrame"]):
            issues.append("Range exceeds " + key)
        for cue in x.get("cues", []):
            sound = "sound:" + cue["sound"]
            if x.get("mute") is True or cue.get("mute") is True:
                skipped.add(sound)
                continue
            marker = info.get("markers", {}).get(cue["marker"], -1)
            if not x["inFrame"] <= marker < x["outFrame"]:
                if not cue.get("optional"):
                    issues.append("Missing or trimmed marker " + cue["marker"])
                skipped.add(sound)
                continue
            if review_only(cue):
                issues.append("Review-only cue " + sound)
            audio = state["sources"].get(sound)
            inspect(sound, audio)
            if "transient" in cue and cue["transient"] not in (audio or {}).get("transients", {}):
                issues.append("Missing transient for " + sound)
    if "mediaHashes" in seq:
        old = seq["mediaHashes"]
        for key in sorted(pins.keys() | (old.keys() - skipped)):
            if pins.get(key) != old.get(key):
                issues.append("Changed hash " + key)
    if mode == "delivery" and issues:
        raise ValueError("Delivery blocked: " + " · ".join(dict.fromkeys(issues)))
    return {**seq, "mode": mode, "mediaHashes": pins}, list(dict.fromkeys(issues))


def load(root):
    root = root.resolve()
    p = read(root / "promo.json")
    mode = p.get("mode", "review")
    if mode not in ("review", "delivery"):
        raise ValueError("Unknown mode")
    local = root / "promo.local.json"
    settings = read(local) if local.exists() else {}
    library = (root / (settings.get("libraryRoot") or os.getenv("GBROS_LIBRARY_ROOT") or ".")).resolve()
    extra = settings.get("mediaRoots", [])
    if not isinstance(extra, list) or not all(isinstance(s, str) and s for s in extra):
        raise ValueError("mediaRoots must be a list of paths")
    roots = [root, library, *((root / s).resolve() for s in extra)]
    tools = settings.get("tools") or os.getenv("GBROS_PRODUCTION_TOOLS")

    def locate(base, name):
        if name.startswith("@library/"):
            path = (library / name[9:]).resolve()
            if not path.is_relative_to(library):
                raise ValueError("Escaped library mapping")
            return path
        return (base / name).resolve()

    assets = locate(root, p["assets"])
    catalog = locate(root, p.get("catalog", "@library/catalog.json"))
    cat = read(catalog) if catalog.exists() else {}
    manifest = read(assets)
    board = locate(root, p["sequence"])
    seq = read(board)
    validate(seq)
    if Fraction(p["fps"]) <= 0:
        raise ValueError("Invalid fps")
    problems, blockers, files, sources = [], [], {}, {}
    if not tools or not (root / tools).is_file():
        problems.append("Production tools unavailable")
    if not cat or p.get("revision", cat.get("revision")) != cat.get("revision"):
        blockers.append("Missing catalog or revision mismatch")
    if p.get("palette") and p["palette"] not in index(cat.get("palettes", [])):
        problems.append("Unavailable palette " + p["palette"])
    if p["project"] == "fixture" or any(review_only(doc) for doc in (
            cat, {k: v for k, v in p.items() if k != "mode"}, manifest)):
        blockers.append("Review-only catalog or fixture")

    def media(base, row, key):
        info = {k: row[k] for k in (
            "fps", "frames", "markers", "holds", "role", "sha256", "approved", "finishedMedia",
            "rawRedistribution", "reviewOnly", "review", "fixture", "transientSample",
            "transients", "sampleRate", "samples") if k in row}
        info["reviewOnly"] = review_only(row)
        if row.get("path"):
            name = row["path"]
            if PureWindowsPath(name).anchor or ":" in name or "\\" in name:
                raise ValueError("Expected portable media path: " + key)
            path = locate(base, row["path"])
            if not any(path.is_relative_to(r) for r in roots):
                raise ValueError("Media outside configured roots: " + key)
            if path.is_file() and path.suffix.lower() in (
                ".mp4", ".webm", ".mov", ".wav", ".mp3", ".png", ".jpg", ".jpeg", ".webp"
            ):
                if row.get("sha256"):
                    with path.open("rb") as stream:
                        h = hashlib.sha256()
                        for block in iter(lambda: stream.read(1024 * 1024), b""):
                            h.update(block)
                    if h.hexdigest() != row["sha256"]:
                        problems.append("Hash mismatch " + key)
                        return info
                url = f"/media/{len(files)}"
                files[url] = path
                info.update(url=url, kind=mimetypes.guess_type(path.name)[0].split("/")[0])
                return info
        problems.append("Missing media " + key)
        return info

    for group, base, records in [
        ("asset", assets.parent, manifest["assets"]),
        ("sound", catalog.parent, cat.get("sounds", [])),
    ]:
        for key, row in index(records).items():
            if (str(row.get("role")).lower() == "proxy"
                    or row.get("proxy") is True or row.get("isProxy") is True):
                row["role"] = "proxy"
            if row.get("role") == "proxy" and not any(
                x.get("asset") == key and proxy_allowed(x) for x in seq["items"]
            ):
                sources[group + ":" + key] = {"role": "proxy"}
                continue
            sources[group + ":" + key] = media(base, row, key)
    for key, row in index(cat.get("motions", [])).items():
        info = {k: row[k] for k in ("fps", "frames", "markers", "holds", "fixture", "reviewOnly") if k in row}
        info["reviewOnly"] = review_only(row)
        info["previews"] = {style: media(catalog.parent, record, key + ":" + style)
                            for style, record in row.get("previews", {}).items()}
        sources["motion:" + key] = info
    state = dict(project=p["project"], fps=p["fps"], sampleRate=p.get("sampleRate", 48000),
                 style=p.get("designSystem", "studio"), sequence=seq, sources=sources,
                 key=hashlib.sha256((str(board) + mode).encode()).hexdigest(),
                 mode=mode, fixture=bool(p.get("fixture") or str(cat.get("revision", "")).startswith("fixture")),
                 problems=problems, blockers=blockers)
    _, state["issues"] = gate(state, seq)
    return state, files


def candidate(board, target, previous, project=None):
    seq = read(board)
    validate(seq)
    if project:
        state, _ = load(project)
        if state["mode"] == "delivery" and seq != state["sequence"]:
            raise ValueError("Resolve the exact project sequence before delivery")
        seq, _ = gate(state, seq)
    else:
        if seq.get("mode", "review") != "review":
            raise ValueError("Delivery requires a project")
        seq["mode"] = "review"
        if any(x.get("allowProxy") and not proxy_allowed(x) for x in seq["items"]):
            raise ValueError("Unauthorized proxy use")
    names = ("sequence.json", "Cut.tsx")
    before = {name: (previous / name).read_text(encoding="utf8") if previous else ""
              for name in names}
    target.mkdir(parents=True, exist_ok=False)
    (target / names[0]).write_text(json.dumps(seq, indent=2) + "\n", encoding="utf8")
    shutil.copyfile(HERE / names[1], target / names[1])
    with (target / "changes.diff").open("w", encoding="utf8") as diff:
        for name in names:
            diff.writelines(difflib.unified_diff(
                before[name].splitlines(True), (target / name).read_text(encoding="utf8").splitlines(True),
                "previous/" + name, "candidate/" + name))


def serve(root, port):
    state, files = load(root)
    pages = {"/": HERE / "index.html", "/app.js": HERE / "app.js",
             "/sound.js": HERE / "sound.js", **files}

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            host = f"127.0.0.1:{self.server.server_port}"
            if (self.path != "/check" or self.headers.get("Host") != host
                    or self.headers.get("Origin") != "http://" + host):
                return self.send_error(403)
            try:
                size = int(self.headers["Content-Length"])
                if not 0 < size <= 8_000_000:
                    return self.send_error(413)
                board, issues = gate(state, json.loads(self.rfile.read(size)))
                response = dict(board=board, issues=issues)
            except (ValueError, KeyError, TypeError, AttributeError, ZeroDivisionError) as error:
                response = dict(error=str(error))
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(response).encode())

        def do_GET(self):
            if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
                return self.send_error(403)
            route = urlsplit(self.path).path
            if route == "/state":
                data = json.dumps(state).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                return self.wfile.write(data)
            if route not in pages:
                return self.send_error(404)
            path = pages[route]
            if route in files and (not path.is_file() or path.resolve() != path):
                return self.send_error(404)
            size = path.stat().st_size
            start, end = 0, size - 1
            if "Range" in self.headers:
                try:
                    a, b = self.headers["Range"].removeprefix("bytes=").split("-")
                    start = int(a) if a else max(0, size - int(b))
                    if a and b:
                        end = min(end, int(b))
                    if not 0 <= start <= end:
                        raise ValueError
                except ValueError:
                    return self.send_error(416)
                self.send_response(206)
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            else:
                self.send_response(200)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Type", mimetypes.guess_type(path.name)[0])
            self.send_header("Content-Length", str(end-start+1))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            with path.open("rb") as stream:
                stream.seek(start)
                while start <= end:
                    data = stream.read(min(65536, end-start+1))
                    if not data:
                        break
                    try:
                        self.wfile.write(data)
                    except ConnectionError:  # Switching shots cancels the previous range request.
                        return
                    start += len(data)

    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"http://127.0.0.1:{server.server_port}/", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("project", nargs="?", type=Path)
    cli.add_argument("--port", type=int, default=3847)
    cli.add_argument("--candidate", nargs=2, type=Path, metavar=("BOARD", "NEW_DIR"))
    cli.add_argument("--previous", type=Path)
    args = cli.parse_args()
    if args.candidate:
        candidate(*args.candidate, args.previous, args.project)
    else:
        serve((args.project or HERE / "fixture").resolve(), args.port)
