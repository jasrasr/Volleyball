import importlib.util
import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

spec = importlib.util.spec_from_file_location("launcher", Path(__file__).resolve().parents[1] / "scripts" / "launch-local.py")
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)

class LauncherTests(unittest.TestCase):
    def test_random_port_persistent_draft_and_write_guard(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "draft.json"
            a = launcher.create_server(path)
            b = launcher.create_server(path)
            servers = [a, b]
            for server in servers:
                threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                self.assertNotEqual(a.server_port, b.server_port)
                self.assertEqual(a.server_address[0], "127.0.0.1")
                def request(server, method="GET", payload=None, origin=None, editor=True):
                    host = f"http://127.0.0.1:{server.server_port}"
                    headers = {"Content-Type": "application/json", "Origin": origin or host}
                    if editor:
                        headers["X-Volleyball-Local"] = "1"
                    body = None if payload is None else json.dumps(payload).encode()
                    with urlopen(Request(host + launcher.API, data=body, headers=headers, method=method)) as response:
                        return json.load(response)
                season = json.loads((launcher.ROOT / "data/season.json").read_text())
                self.assertIsNone(request(a)["draft"])
                with self.assertRaises(HTTPError) as ex:
                    request(a, "PUT", season, origin="https://other.example")
                self.assertEqual(ex.exception.code, 403)
                with self.assertRaises(HTTPError):
                    request(a, editor=False)
                self.assertTrue(request(a, "PUT", season)["saved"])
                self.assertEqual(request(b)["draft"], season)
                self.assertTrue(request(b, "DELETE")["deleted"])
                self.assertIsNone(request(a)["draft"])
            finally:
                for server in servers:
                    server.shutdown()
                    server.server_close()

    def test_page_files_are_never_cached(self):
        server = launcher.create_server(Path("unused.json"))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            for name in ("styles.css", "app.mjs", "engine.mjs", "index.html"):
                with urlopen(f"http://127.0.0.1:{server.server_port}/{name}") as response:
                    self.assertEqual(response.headers.get_all("Cache-Control"), ["no-store"], name)
        finally:
            server.shutdown()
            server.server_close()

if __name__ == "__main__":
    unittest.main()
