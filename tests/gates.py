"""Policy checks with synthetic records. Optional real inputs: INDEX LIBRARY SAMPLES GENERATORS."""
import hashlib
import json
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "plugins/promo-kit"))
from review import candidate, gate, load, read


def reject(call, message):
    try:
        call()
    except ValueError as exc:
        assert message.lower() in str(exc).lower(), exc
    else:
        raise AssertionError("Expected failure: " + message)


with tempfile.TemporaryDirectory() as work:
    base = Path(work)
    project = base / "campaign"
    project.mkdir()

    def save(name, value):
        (project / (name + ".json")).write_text(json.dumps(value), encoding="utf8")

    item = dict(id="shot", asset="clip", inFrame=0, outFrame=20, startFrame=0, speed="1/1",
                cues=[dict(marker="touch", sound="pin")])
    seq = dict(version=1, items=[item])
    save("sequence", seq)
    promo = dict(project="Test", fps="24/1", sequence="sequence.json", assets="assets.json",
                 catalog="catalog.json")
    save("promo", promo)
    (base / "clips").mkdir()
    (base / "clips/test.mp4").write_bytes(b"synthetic")
    (project / "test.wav").write_bytes(b"synthetic")
    digest = hashlib.sha256(b"synthetic").hexdigest()
    asset = dict(id="clip", role="master", path="../clips/test.mp4", sha256=digest, fps="24/1",
                 frames=20, markers=dict(touch=10))
    sound = dict(id="pin", path="test.wav", sha256=digest)
    save("assets", dict(assets=[asset]))
    save("catalog", dict(sounds=[sound]))
    reject(lambda: load(project), "outside configured roots")
    save("promo.local", dict(libraryRoot="../library", mediaRoots=["../clips"]))
    state, files = load(project)
    assert len(files) == 2 and len([i for i in state["issues"] if "Pending" in i]) == 2
    review, _ = gate(state, seq)
    assert review["mode"] == "review" and review["mediaHashes"]["asset:clip"] == digest
    assert str(base) not in json.dumps(review)
    promo["mode"] = "delivery"
    save("promo", promo)
    reject(lambda: load(project), "pending")
    asset.update(approved=True, finishedMedia=True, rawRedistribution=False)
    save("assets", dict(assets=[asset]))
    reject(lambda: load(project), "sound:pin")
    sound.update(approved=True, finishedMedia=True, rawRedistribution=False)
    save("catalog", dict(sounds=[sound]))
    state, _ = load(project)
    reject(lambda: gate(state, review), "mode")
    reject(lambda: gate(state, dict(seq, mediaHashes={"sound:pin":"changed"})), "changed hash")
    delivery, _ = gate(state, seq)
    save("sequence", delivery)
    reject(lambda: candidate(project / "sequence.json", base / "unsafe", None), "project")
    candidate(project / "sequence.json", base / "safe", None, project)
    assert read(base / "safe/sequence.json") == delivery
    save("sequence", seq)
    save("catalog", dict(review=True, sounds=[sound]))
    reject(lambda: load(project), "review-only")
    save("catalog", dict(sounds=[sound]))
    asset.update(role="proxy", approved=False)
    save("assets", dict(assets=[asset]))
    reject(lambda: load(project), "proxy requires")
    item.update(allowProxy=True, purpose="technical-wall")
    save("sequence", seq)
    reject(lambda: load(project), "pending")
    promo["mode"] = "review"
    save("promo", promo)
    state, _ = load(project)
    assert state["sources"]["asset:clip"]["role"] == "proxy"
    asset["path"] = "@library/../clips/test.mp4"
    save("assets", dict(assets=[asset]))
    reject(lambda: load(project), "escaped library")
    print("Root, proxy, delivery, pin and handoff gates passed")

    if len(sys.argv)>1:
        index, library, samples, generators = map(Path, sys.argv[1:])
        external = read(index)["assets"][0]
        promo.update(assets=str(index.resolve()),catalog="@library/catalog.json")
        save("promo", promo)
        save("promo.local", dict(libraryRoot=str(library.resolve()),
                                 mediaRoots=[str(samples.resolve()),str(generators.resolve())]))
        item.update(asset=external["id"], cues=[])
        save("sequence", seq)
        state, files = load(project)
        info = state["sources"]["asset:"+external["id"]]
        assert info["sha256"] == external["sha256"] and files[info["url"]].is_relative_to(samples.resolve())
        assert any("Pending" in s for s in state["issues"])
        save("promo.local", dict(libraryRoot=str(library.resolve()),mediaRoots=[str(generators.resolve())]))
        reject(lambda: load(project), "outside configured roots")
        print("External index passed",external["id"])
