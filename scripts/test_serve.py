#!/usr/bin/env python3
"""Checks the local server headers, runtime rules, and self-contained app assets."""

import functools
import json
import os
import re
import sys
import threading
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import serve  # noqa: E402

ROOT = serve.ROOT
failures = []


def check(condition, description):
    if not condition:
        failures.append(description)


headers = serve.POLICY.for_path("/index.html")
check(headers.get("X-Frame-Options") == "SAMEORIGIN", "index is SAMEORIGIN so tests can frame it")
check("Content-Security-Policy" not in headers, "server does not send a CSP header")
check(headers.get("Cache-Control", "").startswith("no-store"), "dev server disables caching")
check(headers.get("X-Robots-Tag") == "noindex, nofollow", "robots tag is set")
check("interest-cohort" not in headers.get("Permissions-Policy", ""), "no obsolete interest-cohort policy")
check(serve.LOOPBACK_HOSTS == ("127.0.0.1", "::1"), "dev server binds loopback only")

index = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
check('rel="manifest"' in index, "index links a manifest")
check('name="version"' in index, "index carries a version meta")
check("../../" not in index, "index does not reach outside this app")
check("stand.js" in index, "index loads the app menu")
check('href="LICENSE.txt"' in index, "licence link is a text file")
check('http-equiv="Permissions-Policy"' not in index, "index has no ignored Permissions-Policy meta")
check(os.path.isfile(os.path.join(ROOT, "LICENSE.txt")), "LICENSE.txt is in the app")

offline = open(os.path.join(ROOT, "offline.html"), encoding="utf-8").read()
check("seclusa-base.css" in offline, "offline.html links seclusa-base.css")
check("mono.css" in offline, "offline.html links mono.css")
check("theme-game.js" in offline, "offline.html loads theme-game.js")
check('http-equiv="Permissions-Policy"' not in offline, "offline.html has no ignored Permissions-Policy meta")

dm_sans_ofl = os.path.join(ROOT, "assets", "fonts", "OFL-DM-SANS.txt")
check(
    os.path.isfile(dm_sans_ofl) and "DM Sans" in open(dm_sans_ofl, encoding="utf-8").read(),
    "DM Sans OFL licence is present",
)

manifest_raw = open(os.path.join(ROOT, "manifest.json"), encoding="utf-8").read()
manifest = json.loads(manifest_raw)
check(bool(manifest.get("version")), "manifest has a version")
check(bool(manifest.get("start_url")), "manifest has a start_url")
meta_ver = re.search(r'<meta\s+name="version"\s+content="([^"]+)"', index)
check(bool(meta_ver and meta_ver.group(1) == manifest.get("version")), "index version matches manifest version")

sw_src = open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read()
asset_paths = re.findall(r"'\./([^']*)'", sw_src)
checked_assets = [p for p in asset_paths if p and not p.endswith("/")]
check(len(checked_assets) > 0, "sw.js declares precached assets")
for rel in checked_assets:
    check(os.path.isfile(os.path.join(ROOT, rel)), f"sw.js asset exists on disk: ./{rel}")


class QuietHandler(serve.NoCacheHandler):
    def log_message(self, fmt, *args):
        pass


handler = functools.partial(QuietHandler, directory=ROOT)
server = serve.LoopServer(("127.0.0.1", 0), handler)
port = server.server_address[1]
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
try:
    with urllib.request.urlopen(f"http://127.0.0.1:{port}/manifest.json", timeout=5) as resp:
        ctype = resp.headers.get("Content-Type", "")
        check(resp.status == 200 and ctype.startswith("application/manifest+json"), "manifest.json serves application/manifest+json")

    try:
        urllib.request.urlopen(f"http://127.0.0.1:{port}/.gitignore", timeout=5)
        check(False, "dotfile request must return 404")
    except urllib.error.HTTPError as err:
        check(err.code == 404, "dotfile request returns 404")

    # Exercise non-loopback rejection in send_head directly.
    sent_errors = []
    fake = serve.NoCacheHandler.__new__(serve.NoCacheHandler)
    fake.path = "/index.html"
    fake.client_address = ("192.0.2.1", 12345)
    fake.send_error = lambda code, msg=None: sent_errors.append(code)
    result = serve.NoCacheHandler.send_head(fake)
    check(result is None and sent_errors == [403], "non-loopback client receives 403")
finally:
    server.shutdown()
    server.server_close()

if failures:
    print("FAIL")
    for item in failures:
        print(" -", item)
    sys.exit(1)

print("ok")
