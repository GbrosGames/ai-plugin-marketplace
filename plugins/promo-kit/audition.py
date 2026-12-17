"""Make stand-in A/B loops for testing the review UI, never a production score."""
import json
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1])
root.mkdir(parents=True, exist_ok=False)
assets, choices = [], []
for name, frequency in [("low", 220), ("high", 440)]:
    path = name + ".wav"
    subprocess.run(["ffmpeg", "-v", "error", "-n", "-f", "lavfi", "-i",
                    f"sine=frequency={frequency}:sample_rate=48000:duration=6",
                    "-af", "tremolo=f=2:d=1,afade=t=in:d=0.03,afade=t=out:st=5.9:d=0.1",
                    "-c:a", "pcm_s24le", str(root / path)], check=True)
    assets.append(dict(id=name, role="master", path=path, frames=144, fps="24/1"))
    choices.append(dict(asset=name))
item = dict(id="listen", asset="low", startFrame=0, inFrame=0, outFrame=144,
            speed="1/1", choices=choices)
for filename, data in {
    "assets": dict(assets=assets),
    "sequence": dict(items=[item]),
    "catalog": dict(revision="fixture"),
    "promo": dict(project="Pulse comparison", fixture=True, fps="24/1", sampleRate=48000,
                  assets="assets.json", sequence="sequence.json", catalog="catalog.json")
}.items():
    (root / (filename + ".json")).write_text(json.dumps(dict(version=1, **data), indent=2),
                                            encoding="utf8")
