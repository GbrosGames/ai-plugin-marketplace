"""Inspect isolated Codex discovery without a model request. Pass the Codex executable."""
import json
import os
import subprocess
import sys
from pathlib import Path

assert os.environ["CODEX_HOME"]
proc = subprocess.Popen([sys.argv[1], "app-server"], stdin=subprocess.PIPE,
                        stdout=subprocess.PIPE, text=True, encoding="utf8")


def request(number, method, params):
    print(json.dumps(dict(id=number, method=method, params=params)), file=proc.stdin, flush=True)
    for line in proc.stdout:
        message = json.loads(line)
        if message.get("id") == number:
            assert "result" in message, message
            return message["result"]
    raise RuntimeError("Server exited")


try:
    request(1, "initialize", {"clientInfo": {"name": "check", "version": "1"}})
    data = request(2, "skills/list", {"forceReload": True})["data"][0]
    for folder in sorted((Path(__file__).resolve().parents[1] / "plugins").iterdir()):
        expected = {path.parent.name for path in folder.glob("skills/*/SKILL.md")}
        found = {Path(s["path"]).parent.name for s in data["skills"]
                 if folder.name in Path(s["path"]).parts and s["enabled"]}
        print(folder.name, sorted(found))
        assert found == expected, data.get("errors")
finally:
    proc.stdin.close()
    proc.wait(timeout=10)
