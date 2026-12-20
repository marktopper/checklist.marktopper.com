"""Run against the loopback Docker preview or the published checklist."""
import json
import re
import sys
import time
from urllib.request import Request, urlopen

base = sys.argv[1]
assert base in ("http://127.0.0.1:18137", "https://checklist.dots.to")
with urlopen(base + "/", timeout=15) as result:
    page = result.read().decode()
assets = re.findall(r'(?:src|href)="((?:readiness/)?[a-z-]+\.(?:js|css)\?v=[0-9a-f]+)"', page)
assert len(assets) >= 12
for path in ["/" + name for name in assets] + ["/inter.woff2", "/api/v1/health"]:
    with urlopen(base + path, timeout=15) as result:
        body = result.read()
        assert result.status == 200 and body, path
        if path.endswith("/health"):
            assert json.loads(body)["public_read_contract"] == 2
        if "?v=" in path:
            import hashlib
            assert hashlib.sha256(body).hexdigest().startswith(path.split("?v=")[1]), path
        print(path, result.status)

url = base + "/api/v1/scans"
headers = {"Accept": "application/json", "Content-Type": "application/json"}
if "--check-owned-page" not in sys.argv[2:]:
    sys.exit(0)
payload = json.dumps({"url": "https://checklist.dots.to/", "public_read": True}).encode()
with urlopen(Request(base + "/api/v2/scans", payload, headers), timeout=15) as response:
    job = json.load(response)
headers["X-Checklist-Report"] = "2"
headers["Authorization"] = "Bearer " + job["token"]
for _ in range(25):
    time.sleep(2)
    with urlopen(Request(url + "/" + job["id"], headers=headers), timeout=15) as response:
        report = json.load(response)
    print(report["status"])
    if report["status"] in ("failed", "completed"):
        break
assert report["status"] == "completed", report["status"]
results = report["results"]
assert results["version"] == 2 and results["requests"] == ["robots", "page"]
assert results["requested_url"] == results["final_url"] == "https://checklist.dots.to/"
checks = {check["key"]: check for check in results["checks"]}
assert len(checks) == len(results["checks"])
assert checks["c015"]["status"] == "pass"
assert checks["http_status"]["evidence"] == "200"
assert "source" not in checks
for key in ["html_title", "language", "description", "c001"]:
    assert checks[key]["status"] == "pass", key
print(len(checks), "findings on the expected homepage")
