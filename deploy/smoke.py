"""Run against the loopback Docker preview or the published checklist."""
import json
import sys
import time
from urllib.request import Request, urlopen

base = sys.argv[1]
assert base in ("http://127.0.0.1:18137", "https://checklist.marktopper.com")
for path in ("/", "/app.js", "/sync.js", "/styles.css", "/inter.woff2", "/api/v1/health"):
    with urlopen(base + path, timeout=15) as result:
        assert result.status == 200 and result.read(), path
        print(path, result.status)

url = base + "/api/v1/scans"
headers = {"Accept": "application/json", "Content-Type": "application/json"}
payload = json.dumps({"url": "https://example.com/"}).encode()
with urlopen(Request(url, payload, headers), timeout=15) as response:
    job = json.load(response)
headers["Authorization"] = "Bearer " + job["token"]
for _ in range(25):
    time.sleep(2)
    with urlopen(Request(url + "/" + job["id"], headers=headers), timeout=15) as response:
        report = json.load(response)
    print(report["status"])
    if report["status"] in ("failed", "completed"):
        break
assert report["status"] == "completed" and report["results"]["checks"]
print(len(report["results"]["checks"]), "findings")
