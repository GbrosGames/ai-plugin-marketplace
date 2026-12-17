"""Verify exported boards with the installed production CLI and real library snapshots."""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "plugins/promo-kit"))
from review import candidate, gate, load, read

tool = os.environ["GBROS_PRODUCTION_TOOLS"]
private, public = (Path(arg).resolve() for arg in sys.argv[1:])


def save(name, value):
    (root / name).write_text(json.dumps(value), encoding="utf8")


def run(*args, fail=False):
    result = subprocess.run([tool, *args], text=True, capture_output=True)
    if fail:
        assert result.returncode and "sequence mode conflicts" in result.stderr.lower(), result
    else:
        assert result.returncode == 0, result.stderr


for mode, library in [("review", private), ("delivery", public)]:
    with tempfile.TemporaryDirectory() as work:
        root = Path(work)
        project = root / "promo.json"
        out = root / "resolved"
        save("promo.local.json", dict(libraryRoot=str(library)))
        save("promo.json", dict(project="Motion pilot", version=1, mode=mode,
                                designSystem="studio", fps="60/1", sampleRate=48000,
                                assets="assets.json", sequence="sequence.json",
                                catalog="@library/catalog.json"))
        save("assets.json", dict(version=1, assets=[]))
        title = dict(id="title", motion="outline-word-fill", style="studio",
                     inFrame=12, outFrame=84, speed="3/2", startFrame=120)
        if mode == "review":
            title["cues"] = [dict(marker="fill", sound="motion.pin.d5", gainDb=-9, offsetSamples=480)]
        save("sequence.json", dict(version=1, items=[title]))
        state, _ = load(root)
        board, issues = gate(state, state["sequence"])
        assert bool(issues) == (mode == "review")
        save("sequence.json", board)
        candidate(root / "sequence.json", root / "cut", None, root)
        assert read(root / "cut/sequence.json") == board
        run("timeline", "resolve", project, "--out", out)
        timeline = read(out / "timeline.json")
        lock = read(out / "media.lock.json")
        assert timeline["mode"] == lock["mode"] == board["mode"] == mode
        assert board["mediaHashes"].items() <= lock["inputs"].items()
        assert timeline["frames"] == 216
        if mode == "review":
            run("audio", "mix", project, "--out", out)
            assert timeline["placements"][0]["startSample"] == 140800 + 480 - 10
            run("timeline", "resolve", project, "--mode", "delivery", "--out", root / "blocked", fail=True)
        print(mode, "handoff passed", timeline["frames"], "frames", len(board["mediaHashes"]), "pins")
