"""Inspect isolated Codex discovery without a model request. Pass the Codex executable."""
import json
import os
import subprocess
import sys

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
    for plugin, count in [("promo-kit", 9), ("prompt-kit", 4)]:
        names = [s["name"] for s in data["skills"] if plugin in s["path"] and s["enabled"]]
        print(plugin, names)
        assert len(names) == count, data.get("errors")
finally:
    proc.stdin.close()
    proc.wait(timeout=10)
