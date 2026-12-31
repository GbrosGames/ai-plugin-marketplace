"""Offline Promo Kit checks. Optionally pass the shared fixture and GBROS_PRODUCTION_TOOLS."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
kit = root / "plugins/promo-kit"
sys.path.insert(0, str(kit))
sys.dont_write_bytecode = True
from review import candidate, load, read


def resolve(project, out):
    subprocess.run([os.environ["GBROS_PRODUCTION_TOOLS"], "timeline", "resolve",
                    project / "promo.json", "--out", out], check=True, stdout=subprocess.PIPE)
    return read(out / "timeline.json")


with tempfile.TemporaryDirectory() as work:
    tmp = Path(work)
    relay = kit / "fixture"
    assert load(relay)[0]["fps"] == "24/1"
    old = tmp / "old"
    candidate(relay / "sequence.json", old, None)
    (old / "Cut.tsx").write_text("// manual edit\n")
    try:
        candidate(relay / "sequence.json", old, None)
        raise AssertionError("Overwrote previous revision")
    except FileExistsError:
        pass
    candidate(relay / "sequence.json", tmp / "new", old)
    assert "manual edit" in (tmp / "new/changes.diff").read_text()
    assert (old / "Cut.tsx").read_text() == "// manual edit\n"
    if os.getenv("GBROS_PRODUCTION_TOOLS"):
        assert resolve(relay, tmp / "relay")["frames"] == 144
    if len(sys.argv) > 1:
        project = tmp / "moved project"
        shutil.copytree(sys.argv[1], project)
        state, files = load(project)
        assert len(files) == 2 and state["mode"] == "review" and state["fixture"]
        if os.getenv("GBROS_PRODUCTION_TOOLS"):
            actual = resolve(project, tmp / "base")
            expected = read(project / "expected.json")
            assert {k: actual[k] for k in expected} == expected
            for item in state["sequence"]["items"]:
                item["startFrame"] += 12
            (project / "sequence.json").write_text(json.dumps(state["sequence"]))
            moved = resolve(project, tmp / "moved")
            assert [e["sample"] for e in moved["events"]] == [192000, 268800]
            print("Shared timing and +12 frame shift passed")
        (project / "master.mp4").write_bytes(b"corrupt")
        assert "Hash mismatch capture.test" in load(project)[0]["problems"]
        (project / "master.mp4").unlink()
        assert "Missing media capture.test" in load(project)[0]["problems"]
print("Promo Kit candidate checks passed")
