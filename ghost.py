"""Run GHOST//IR on Windows with local OCR and optional VirusTotal reports."""
import base64
import ipaddress
import json
import os
from pathlib import Path
import re
import subprocess
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
ADDRESS = ("127.0.0.1", 8765)
HOST = "%s:%s" % ADDRESS
ORIGIN = "http://" + HOST
KEY = os.environ.get("VT_API_KEY")
OCR = (ROOT / "ocr.ps1").read_text(encoding="utf-8")


def public_host(host):
    try:
        ip = ipaddress.ip_address(host)
        return ip.is_global and not ip.is_multicast
    except ValueError:
        return bool(re.fullmatch(r"(?:[a-z0-9-]{1,63}\.)+[a-z]{2,63}", host, re.I)
                    and not host.lower().endswith((".local", ".internal", ".lan", ".corp", ".home", ".test", ".invalid", ".localhost")))


def report_path(kind, value):
    if kind == "hash" and re.fullmatch(r"[\da-f]{32}|[\da-f]{40}|[\da-f]{64}", value, re.I):
        return "files/" + value
    if kind in ("ip", "domain") and public_host(value):
        return ("ip_addresses/" if kind == "ip" else "domains/") + value
    if kind == "url":
        url = urlsplit(value)
        if url.scheme in ("http", "https") and public_host(url.hostname or "") and url.username is None:
            return "urls/" + base64.urlsafe_b64encode(value.encode()).decode().rstrip("=")
    raise ValueError("Unsupported indicator")


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, data, mime="application/json"):
        body = data if isinstance(data, bytes) else json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get("Host") != HOST:
            return self.send_error(403)
        path = self.path.split("?")[0]
        if path == "/api/status":
            return self.reply(200, {"vt": bool(KEY)})
        if path in ("/", "/index.html"):
            return self.reply(200, (ROOT / "index.html").read_bytes(), "text/html; charset=utf-8")
        if re.fullmatch(r"/(js/[\w-]+\.js|css/app\.css)", path):
            asset = ROOT / path[1:]
            if asset.is_file():
                return self.reply(200, asset.read_bytes(), "text/css" if path.endswith(".css") else "text/javascript")
        self.send_error(404)

    def do_POST(self):
        if self.headers.get("Host") != HOST or self.headers.get("Origin") != ORIGIN:
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= (32 * 1024 * 1024 if self.path == "/api/ocr" else 8192):
                return self.send_error(413)
            payload = self.rfile.read(size)
            if self.path == "/api/ocr":
                result = subprocess.run(
                    ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", OCR],
                    input=base64.b64encode(payload), capture_output=True, timeout=45, check=True)
                return self.reply(200, {"text": result.stdout.decode("utf-8-sig").strip()})
            if self.path != "/api/report" or not KEY:
                return self.send_error(403)
            item = json.loads(payload)
            path = report_path(item["type"], item["value"])
            request = Request("https://www.virustotal.com/api/v3/" + path, headers={"x-apikey": KEY})
            with urlopen(request, timeout=12) as response:
                stats = json.load(response)["data"]["attributes"]["last_analysis_stats"]
            self.reply(200, {"malicious": stats["malicious"], "suspicious": stats["suspicious"],
                             "total": sum(stats.values())})
        except HTTPError as error:
            self.reply(error.code, {})
        except (KeyError, TypeError, ValueError):
            self.reply(400, {})
        except (OSError, subprocess.SubprocessError):
            self.reply(503, {})


if __name__ == "__main__":
    with ThreadingHTTPServer(ADDRESS, Handler) as server:
        print("GHOST//IR running at", ORIGIN, "— Ctrl+C to stop")
        webbrowser.open(ORIGIN)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
