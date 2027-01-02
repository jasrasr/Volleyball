# File Name: scripts/launch-local.py
# Author: Jason Lamb (with help from ChatGPT)
# Description: Start a loopback-only editor on a random available port.
# Revision: 1.0.1
# Created Date: 2026-12-31
# Modified Date: 2027-01-01
# Changelog: 1.0.1 - Stop the browser caching page files.; 1.0.0 - Random port, browser launch and persistent local draft.
import argparse
import importlib.util
import json
import mimetypes
import os
import tempfile
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DRAFT = Path.home() / ".volleyball" / "season-draft.json"
API = "/__volleyball/draft"
PUBLISH = "/__volleyball/publish"
STATUS = "/__volleyball/status"
LIMIT = 16 * 1024 * 1024

_spec = importlib.util.spec_from_file_location("publish", ROOT / "scripts" / "publish.py")
publisher = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(publisher)

def create_server(draft=DRAFT):
    lock = threading.Lock()
    publishing = threading.Lock()
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(ROOT), **kwargs)
        def end_headers(self):
            # Otherwise F5 can keep an old stylesheet next to a new page.
            self.send_header("Cache-Control", "no-store")
            super().end_headers()
        def valid_host(self):
            return self.headers.get("Host") == f"127.0.0.1:{self.server.server_port}"
        def authorized(self):
            return (self.valid_host()
                    and self.headers.get("Origin") == f"http://127.0.0.1:{self.server.server_port}"
                    and self.headers.get("X-Volleyball-Local") == "1")
        def reply(self, status, payload):
            data = json.dumps(payload).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        def do_GET(self):
            if not self.valid_host():
                return self.reply(403, {"error": "Invalid host"})
            if self.path == STATUS:
                if self.headers.get("X-Volleyball-Local") != "1":
                    return self.reply(403, {"error": "Local editor header required"})
                try:
                    return self.reply(200, publisher.status(ROOT))
                except (OSError, ValueError) as error:
                    return self.reply(500, {"error": f"Status check failed: {error}"})
            if self.path == API:
                # Only a same-origin JS request can add this header.
                if self.headers.get("X-Volleyball-Local") != "1":
                    return self.reply(403, {"error": "Local editor header required"})
                try:
                    with lock:
                        value = json.loads(draft.read_text(encoding="utf-8")) if draft.exists() else None
                    return self.reply(200, {"draft": value})
                except (OSError, ValueError):
                    return self.reply(500, {"error": "Could not read local draft"})
            return super().do_GET()
        def do_PUT(self):
            if self.path != API or not self.authorized():
                return self.reply(403, {"error": "Local editor only"})
            temp = None
            try:
                length = int(self.headers.get("Content-Length", "-1"))
                if not 0 < length <= LIMIT or self.headers.get_content_type() != "application/json":
                    return self.reply(400, {"error": "Invalid JSON size or type"})
                value = json.loads(self.rfile.read(length))
                if not isinstance(value, dict) or value.get("schemaVersion") != 1 or not all(isinstance(value.get(k), list) for k in ("teams", "matches", "divisions", "venues", "snapshots")) or not isinstance(value.get("rules"), dict):
                    return self.reply(400, {"error": "Invalid season draft"})
                with lock:
                    draft.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=draft.parent, delete=False) as f:
                        temp = Path(f.name)
                        json.dump(value, f, indent=2)
                        f.flush()
                        os.fsync(f.fileno())
                    os.replace(temp, draft)
                return self.reply(200, {"saved": True})
            except (ValueError, OSError):
                return self.reply(400, {"error": "Could not save draft"})
            finally:
                if temp is not None:
                    temp.unlink(missing_ok=True)
        def do_POST(self):
            if self.path != PUBLISH or not self.authorized():
                return self.reply(403, {"error": "Local editor only"})
            try:
                length = int(self.headers.get("Content-Length", "-1"))
                if not 0 < length <= 1024 or self.headers.get_content_type() != "application/json":
                    return self.reply(400, {"error": "Invalid request"})
                token = json.loads(self.rfile.read(length)).get("token")
            except (ValueError, AttributeError):
                return self.reply(400, {"error": "Invalid request"})
            if not publishing.acquire(blocking=False):
                return self.reply(409, {"error": "A publish is already running"})
            try:
                if token is None:
                    return self.reply(200, publisher.preview(ROOT, draft))
                return self.reply(200, publisher.publish(ROOT, draft, token))
            except publisher.PublishError as error:
                return self.reply(400, {"error": str(error)})
            except (OSError, ValueError, KeyError) as error:
                return self.reply(500, {"error": f"Publish failed: {error}"})
            finally:
                publishing.release()
        def do_DELETE(self):
            if self.path != API or not self.authorized():
                return self.reply(403, {"error": "Local editor only"})
            try:
                with lock:
                    draft.unlink(missing_ok=True)
                return self.reply(200, {"deleted": True})
            except OSError:
                return self.reply(500, {"error": "Could not reset draft"})
    mimetypes.add_type("text/javascript", ".mjs")
    return ThreadingHTTPServer(("127.0.0.1", 0), Handler)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-open", action="store_true", help="Do not open a browser automatically")
    args = parser.parse_args()
    with create_server() as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"Volleyball local editor: {url}", flush=True)
        print("Press Ctrl+C to stop. Drafts are stored outside the repository.", flush=True)
        if not args.no_open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == "__main__":
    main()
