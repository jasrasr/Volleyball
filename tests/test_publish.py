import importlib.util
import io
import json
import shutil
import tarfile
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("publish", ROOT / "scripts" / "publish.py")
publish = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publish)
FILES = ("data/season.json", "index.html", "README.md", "CHANGELOG.md", "scripts/build-public.mjs")


class PublishTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        for name in FILES:
            (self.root / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(ROOT / name, self.root / name)
        self.draft = self.root / "draft.json"
        self.ran, self.uploaded = [], []

    def season(self):
        return json.loads((self.root / "data/season.json").read_bytes())

    def write_draft(self, change):
        season = self.season()
        change(season)
        self.draft.write_text(json.dumps(season), encoding="utf-8")

    def originals(self):
        return {name: (self.root / name).read_bytes() for name in FILES}

    def run_publish(self, token, fail=False):
        def run(root):
            self.ran.append(root)
            if fail and len(self.ran) == 1:
                raise publish.PublishError("checks failed")

        return publish.publish(self.root, self.draft, token, run=run, upload=self.uploaded.append, validate=lambda *_: None)

    def preview(self):
        return publish.preview(self.root, self.draft, validate=lambda *_: None)

    def test_refuses_test_games(self):
        self.write_draft(lambda s: s["matches"].append({"id": "test-1", "date": "2027-01-07", "home": 32, "away": 27}))
        result = self.preview()
        self.assertTrue(result["problems"])
        with self.assertRaises(publish.PublishError):
            self.run_publish(result["token"])
        self.assertEqual(self.uploaded, [])

    def test_preview_lists_changes_without_writing(self):
        before = self.originals()
        self.write_draft(lambda s: s["subs"].pop(0))
        result = self.preview()
        self.assertEqual(result["problems"], [])
        self.assertTrue(any("Sub removed" in line for line in result["changes"]))
        self.assertEqual(self.originals(), before)

    def test_publish_saves_data_bumps_version_and_uploads(self):
        old = publish.version(self.root)
        self.write_draft(lambda s: s["subs"].pop(0))
        count = len(self.season()["subs"])
        result = self.run_publish(self.preview()["token"])
        major, minor, patch = old.split(".")
        new = f"{major}.{minor}.{int(patch) + 1}"
        self.assertEqual(result["version"], new)
        self.assertEqual(len(self.season()["subs"]), count - 1)
        self.assertIn(f"v{new}", (self.root / "index.html").read_text(encoding="utf-8"))
        self.assertIn(f"Version {new}", (self.root / "README.md").read_text(encoding="utf-8"))
        self.assertIn(f"## {new} ", (self.root / "CHANGELOG.md").read_text(encoding="utf-8"))
        self.assertIn(f"Publish league data for {new}.", (self.root / "scripts/build-public.mjs").read_text(encoding="utf-8"))
        self.assertEqual(self.uploaded, [self.root])

    def test_unchanged_data_uploads_without_a_new_version(self):
        before = self.originals()
        self.run_publish(self.preview()["token"])
        self.assertEqual(self.originals(), before)
        self.assertEqual(self.uploaded, [self.root])

    def test_draft_changed_after_preview_is_refused(self):
        self.write_draft(lambda s: s["subs"].pop(0))
        token = self.preview()["token"]
        self.write_draft(lambda s: s["subs"].clear())
        with self.assertRaises(publish.PublishError):
            self.run_publish(token)
        self.assertEqual(self.uploaded, [])

    def test_failed_checks_restore_every_file(self):
        before = self.originals()
        self.write_draft(lambda s: s["subs"].pop(0))
        with self.assertRaises(publish.PublishError):
            self.run_publish(self.preview()["token"], fail=True)
        self.assertEqual(self.originals(), before)
        self.assertEqual(self.uploaded, [])

    def test_old_draft_keeps_published_history_champions_and_distances(self):
        def strip(s):
            del s["history"], s["champions"]
            for venue in s["venues"]:
                del venue["miles"], venue["minutes"]

        base = self.season()
        self.write_draft(strip)
        merged = publish.candidate(self.root, self.draft)[1]
        self.assertEqual(merged, base)

    def test_announcement_is_listed_and_survives_an_older_draft(self):
        self.write_draft(lambda s: s.update(announcement="No games Jan 14."))
        self.assertIn("Announcement: No games Jan 14.", self.preview()["changes"])
        self.run_publish(self.preview()["token"])
        self.assertEqual(self.season()["announcement"], "No games Jan 14.")
        self.write_draft(lambda s: s.pop("announcement"))
        self.assertEqual(self.preview()["changes"], [])

    def test_uploaded_files_carry_the_current_time(self):
        # A fixed 1970 date leaves the server's compressed copy looking current.
        for name in publish.SITE_FILES:
            (self.root / "deploy/volleyball" / name).parent.mkdir(parents=True, exist_ok=True)
            (self.root / "deploy/volleyball" / name).write_text(name, encoding="utf-8")
        data, expected = publish.site_archive(self.root)
        with tarfile.open(fileobj=io.BytesIO(data)) as archive:
            members = archive.getmembers()
        self.assertEqual([m.name for m in members], list(publish.SITE_FILES))
        self.assertEqual(set(expected), set(publish.SITE_FILES))
        for member in members:
            self.assertLess(abs(member.mtime - time.time()), 60)

    def test_upload_only_replaces_site_files(self):
        script = publish.remote_script()
        for name in publish.SITE_FILES:
            self.assertIn(name, script)
        self.assertNotIn("docs", script)
        self.assertNotIn("--delete", script)
        self.assertEqual(script.count("rm -rf"), 1)
        self.assertIn('rm -rf "$t"', script)


    def test_status_compares_github_and_live_with_this_computer(self):
        folder = self.root / "deploy/volleyball"
        for name in publish.SITE_FILES:
            (folder / name).parent.mkdir(parents=True, exist_ok=True)
            (folder / name).write_bytes(b"x\r\n")
        (folder / "index.html").write_bytes(b"v0.1.5 \xc2\xb7 Updated\r\n")

        def fetch(url):
            name = next(n for n in publish.SITE_FILES if url.split("?")[0].endswith(n))
            if url.startswith(publish.URL):
                if name == "index.html":
                    return "v0.1.4 \u00b7 Updated\n".encode()
                return b"x\n"
            if name == "app.js":
                return b"edited\n"
            return (folder / name).read_bytes().replace(b"\r\n", b"\n")

        when = {"github": "2027-01-01T07:56:00+00:00", "live": None}
        result = publish.status(self.root, fetch, lambda key: when[key])
        self.assertEqual(result["local"], "0.1.5")
        self.assertRegex(result["updated"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+00:00$")
        self.assertEqual(result["github"], {"version": "0.1.5", "state": "different files", "updated": when["github"]})
        self.assertEqual(result["live"], {"version": "0.1.4", "state": "older", "updated": None})

    def test_status_reads_the_live_site_the_way_a_visitor_does(self):
        folder = self.root / "deploy/volleyball"
        pages = {
            "index.html": b'<head><title>V</title></head><body>v0.1.5 \xc2\xb7 Updated<link href="./styles.css?v=aaaa1111">'
                          b'<script type="module" src="./app.js?v=bbbb2222"></script></body>',
            "app.js": b"import {a} from './engine.js?v=cccc3333';",
            "engine.js": b"engine", "styles.css": b"styles", "data/season.json": b"{}",
        }
        for name, data in pages.items():
            (folder / name).parent.mkdir(parents=True, exist_ok=True)
            (folder / name).write_bytes(data)
        tagged = {"styles.css": "?v=aaaa1111", "app.js": "?v=bbbb2222", "engine.js": "?v=cccc3333"}

        def fetch(url):
            name = next(n for n in publish.SITE_FILES if url.split("?")[0].endswith(n))
            if not url.startswith(publish.URL):
                return pages[name]
            if name in tagged and not url.endswith(tagged[name]):
                return b"old cached copy"
            if name != "index.html":
                return pages[name]
            # What Cloudflare adds on the way through.
            return pages[name].replace(
                b"</title>", b'</title><meta name="agent:method" content="GET">').replace(
                b"</body>", b"<script>window.__CF$cv$params={r:'1'};(function(){})();</script>"
                b'<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js/v1"'
                b""" data-cf-beacon='{"r":1}' crossorigin="anonymous"></script>\n</body>""")

        self.assertEqual(publish.status(self.root, fetch, lambda key: None)["live"]["state"], "matches")

    def test_status_reports_an_unreachable_site(self):
        folder = self.root / "deploy/volleyball"
        for name in publish.SITE_FILES:
            (folder / name).parent.mkdir(parents=True, exist_ok=True)
            (folder / name).write_bytes(b"v0.1.5 \xc2\xb7 Updated")

        def fetch(url):
            raise OSError("offline")

        self.assertEqual(publish.status(self.root, fetch, lambda key: None)["live"]["state"], "could not check")

    def test_server_dates_are_converted_and_placeholder_dates_ignored(self):
        self.assertEqual(publish.http_date("Fri, 01 Jan 2027 07:43:44 GMT"), "2027-01-01T07:43:44+00:00")
        self.assertIsNone(publish.http_date("Thu, 01 Jan 1970 00:00:00 GMT"))
        self.assertIsNone(publish.http_date(None))


if __name__ == "__main__":
    unittest.main()
