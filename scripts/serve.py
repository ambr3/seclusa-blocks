#!/usr/bin/env python3
"""
Static server for local testing that never lets the browser cache anything.

The app uses the service worker's versioned cache in production. During local
development, this server sends `Cache-Control: no-store` on every response so
edits are visible immediately. It is a development tool only.

    python3 scripts/serve.py [port]

Default port 8080.

Security headers
----------------
GitHub Pages does not send Content-Security-Policy as a response header; document
CSP lives in each HTML `<meta>` tag. This server mirrors that by omitting a CSP
header while sending local hardening headers:

  - `X-Frame-Options: SAMEORIGIN` (so `test/tests.html` can frame `theme-game.js`)
  - `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag`
  - `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`
  - `Cache-Control: no-store` (dev only)
"""

import functools
import http.server
import os
import socket
import socketserver
import sys
import threading
import urllib.parse

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DEV_OVERRIDES = {
    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    "Pragma": "no-cache",
    "Expires": "0",
}

PERMISSIONS_POLICY = (
    "camera=(), microphone=(), geolocation=(), payment=(), clipboard-read=(), "
    "usb=(), midi=(), serial=(), display-capture=(), accelerometer=(), "
    "gyroscope=(), magnetometer=(), idle-detection=(), screen-wake-lock=(), "
    "browsing-topics=()"
)


def for_path(path):
    """Hardening and framing headers for a request path. No CSP — see module docstring."""
    path = path.split("?")[0]
    if not path.startswith("/"):
        path = "/" + path

    headers = {
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Permissions-Policy": PERMISSIONS_POLICY,
        "X-Robots-Tag": "noindex, nofollow",
        "Cross-Origin-Opener-Policy": "same-origin",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-Frame-Options": "SAMEORIGIN",
    }

    headers.update(DEV_OVERRIDES)
    return headers


class Policy:
    """Path → headers. Kept as a class so test_serve.py can keep `POLICY.for_path`."""

    def for_path(self, path):
        return for_path(path)


POLICY = Policy()

LOOPBACK_ADDRESSES = {"127.0.0.1", "::1", "::ffff:127.0.0.1"}


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    """SimpleHTTPRequestHandler plus headers that defeat every layer of browser cache."""

    def guess_type(self, path):
        if path.endswith("manifest.json") or path.endswith(".webmanifest"):
            return "application/manifest+json"
        return super().guess_type(path)

    def end_headers(self):
        path = urllib.parse.urlsplit(self.path).path
        for name, value in POLICY.for_path(path).items():
            self.send_header(name, value)
        super().end_headers()

    def send_head(self):
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if self.client_address[0] not in LOOPBACK_ADDRESSES:
            self.send_error(403, "Dev server accepts local connections only")
            return None
        if any(part.startswith(".") for part in path.split("/")):
            self.send_error(404, "File not found")
            return None
        return super().send_head()

    def log_message(self, fmt, *args):
        sys.stderr.write("  %s\n" % (fmt % args))


# Loopback only. `::` and `0.0.0.0` used to accept LAN connections and then 403 them.
LOOPBACK_HOSTS = ("127.0.0.1", "::1")


class LoopServer(socketserver.ThreadingTCPServer):
    """Threaded so a service worker and the page can be in flight together."""

    allow_reuse_address = True
    daemon_threads = True


class V6LoopServer(LoopServer):
    address_family = socket.AF_INET6

    def server_bind(self):
        if hasattr(socket, "IPPROTO_IPV6") and hasattr(socket, "IPV6_V6ONLY"):
            try:
                self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 1)
            except OSError:
                pass
        super().server_bind()


def bind_loopback(handler, port):
    """One server per loopback family that this host can bind."""
    specs = ((LoopServer, "127.0.0.1"), (V6LoopServer, "::1"))
    servers = []
    errors = []
    for cls, host in specs:
        if host == "::1" and not socket.has_ipv6:
            continue
        try:
            servers.append(cls((host, port), handler))
        except OSError as err:
            errors.append(err)
    if not servers:
        raise errors[-1]
    return servers


if __name__ == "__main__":
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    servers = bind_loopback(handler, PORT)
    hosts = ", ".join(server.server_address[0] for server in servers)
    banner = [
        f"Seclusa Blocks — dev server on http://127.0.0.1:{PORT}/  (caching disabled)",
        f"  bound {hosts}  — loopback only",
        "  framing headers from scripts/serve.py; document CSP is the HTML <meta>",
    ]
    print("\n".join(banner), flush=True)
    for extra in servers[1:]:
        threading.Thread(target=extra.serve_forever, daemon=True).start()
    try:
        servers[0].serve_forever()
    finally:
        for server in servers:
            server.shutdown()
            server.server_close()
