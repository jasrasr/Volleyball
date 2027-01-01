"""Publish the local draft: save data, rebuild, check and upload the site files.

Used by the Publish button in the local editor. Only SITE_FILES are replaced on
the server; nothing is deleted, so hand-uploaded folders there are left alone.
"""
import gzip
import hashlib
import io
import json
import re
import subprocess
import tarfile
import time
import urllib.request
from datetime import UTC, date, datetime
from email.utils import parsedate_to_datetime
from pathlib import Path

HOST = "hostinger"  # alias in ~/.ssh/config; key login only
REMOTE = "domains/jasr.me/public_html/volleyball"
URL = "https://jasr.me/volleyball/"
GITHUB = "https://raw.githubusercontent.com/jasrasr/volleyball/main/deploy/volleyball/"
COMMITS = "https://api.github.com/repos/jasrasr/volleyball/commits?sha=main&path=deploy/volleyball&per_page=1"
SITE_FILES = ("index.html", "app.js", "engine.js", "styles.css", "data/season.json")
TRACKED = ("data/season.json", "index.html", "README.md", "CHANGELOG.md", "scripts/build-public.mjs")


class PublishError(Exception):
    pass


def command(args, root, stdin=None):
    try:
        done = subprocess.run(args, cwd=root, input=stdin, capture_output=True, timeout=180, check=False)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise PublishError(f"Could not run {args[0]}: {error}") from error
    if done.returncode:
        detail = (done.stderr or done.stdout).decode("utf-8", "replace").strip()
        raise PublishError(f"{args[0]} failed: {detail[-600:]}")
    return done.stdout.decode("utf-8", "replace")


def check_season(root, season):
    script = ("import('./engine.mjs').then(async m=>{let t='';for await(const c of process.stdin)t+=c;"
              "m.validate(JSON.parse(t))}).catch(e=>{console.error(e.message);process.exit(1)})")
    command(["node", "-e", script], root, json.dumps(season).encode())


def build_and_test(root):
    command(["node", "scripts/build-public.mjs"], root)
    command(["node", "--test", "tests/engine.test.mjs", "tests/public.test.mjs"], root)


def candidate(root, draft):
    """Return (published data, data to publish)."""
    base = json.loads((root / "data/season.json").read_bytes())
    season = json.loads(Path(draft).read_text(encoding="utf-8")) if Path(draft).exists() else dict(base)
    # These come from imports and scripts, so an older draft must not undo them.
    for key in ("history", "champions"):
        if key in base:
            season[key] = base[key]
    # Clearing the banner stores "", so a missing value means an older draft.
    if "announcement" in base:
        season.setdefault("announcement", base["announcement"])
    venues = {venue["name"]: venue for venue in base["venues"]}
    season["venues"] = [{**venue, **venues.get(venue["name"], {})} for venue in season["venues"]]
    return base, season


def changes(base, season):
    lines = []
    old_teams = {team["id"]: team for team in base["teams"]}
    for team in season["teams"]:
        if team != old_teams.get(team["id"]):
            lines.append(f"Team changed: #{team['id']} {team['name']}")

    def subs(data):
        return {f"{p['name']} ({p['division']}{', ' + p['gender'] if p.get('gender') else ''})" for p in data.get("subs", [])}

    lines += [f"Sub added: {p}" for p in sorted(subs(season) - subs(base))]
    lines += [f"Sub removed: {p}" for p in sorted(subs(base) - subs(season))]
    old = {m["id"]: m for m in base["matches"]}
    new = {m["id"]: m for m in season["matches"]}
    for label, count in (("added", len(new.keys() - old.keys())),
                         ("removed", len(old.keys() - new.keys())),
                         ("changed", sum(old[k] != new[k] for k in old.keys() & new.keys()))):
        if count:
            lines.append(f"Games {label}: {count}")
    if base["rules"].get("scheduleComplete") != season["rules"].get("scheduleComplete"):
        lines.append(f"Schedule verified: {'yes' if season['rules'].get('scheduleComplete') else 'no'}")
    if base.get("announcement", "") != season.get("announcement", ""):
        lines.append(f"Announcement: {season.get('announcement') or 'removed'}")
    if not lines and base != season:
        lines.append("Other league data changed")
    return lines


def preview(root, draft, validate=check_season):
    base, season = candidate(root, draft)
    problems = []
    tests = sum(str(m.get("id", "")).startswith("test-") for m in season["matches"])
    if tests:
        problems.append(f"{tests} test games are still in your draft. Remove them before publishing.")
    else:
        validate(root, season)
    token = hashlib.sha256(json.dumps([base, season], sort_keys=True).encode()).hexdigest()
    return {"token": token, "changes": changes(base, season), "problems": problems,
            "files": list(SITE_FILES), "target": URL}


def version(root):
    found = re.search(r"^## (\d+\.\d+\.\d+)", (root / "CHANGELOG.md").read_text(encoding="utf-8"), re.MULTILINE)
    return found.group(1)


def replace(path, pattern, repl):
    text, count = re.subn(pattern, repl, path.read_bytes().decode("utf-8"), count=1, flags=re.MULTILINE)
    if not count:
        raise PublishError(f"Could not update the version in {path.name}")
    path.write_bytes(text.encode("utf-8"))


def bump(root, lines):
    """Record a data publish the same way as any other release."""
    old = version(root)
    major, minor, patch = old.split(".")
    new = f"{major}.{minor}.{int(patch) + 1}"
    today = date.today().isoformat()
    # Counts only: names do not belong in the changelog.
    kinds = {}
    for line in lines:
        kind = line.split(":")[0].lower()
        kinds[kind] = kinds.get(kind, 0) + 1
    summary = ", ".join(f"{kind} ({count})" if count > 1 else kind for kind, count in kinds.items())
    nl = "\r\n" if b"\r\n" in (root / "CHANGELOG.md").read_bytes() else "\n"
    replace(root / "CHANGELOG.md", rf"^## {re.escape(old)}", f"## {new} — {today}{nl}- Publish league data: {summary}.{nl}{nl}## {old}")
    replace(root / "index.html", rf"v{re.escape(old)} · Updated \d{{4}}-\d\d-\d\d", f"v{new} · Updated {today}")
    replace(root / "README.md", rf"Version {re.escape(old)}", f"Version {new}")
    for name in ("index.html", "data/season.json"):
        replace(root / "scripts/build-public.mjs", rf"^( '{re.escape(name)}':\[.*?)(\],?\r?)$",
                lambda m: f"{m[1]},['{today}','Publish league data for {new}.']{m[2]}")
    return new


def remote_script():
    files = " ".join(SITE_FILES)
    return (f"set -e; cd '{REMOTE}'; t=$(mktemp -d .publish.XXXXXX); trap 'rm -rf \"$t\"' EXIT; "
            f"tar -xf - -C \"$t\"; mkdir -p data; for f in {files}; do mv -f \"$t/$f\" \"$f\"; done; "
            f"sha256sum {files}")


def site_archive(root):
    """Return a tar of the site files and the checksum expected for each."""
    folder = root / "deploy" / "volleyball"
    buffer = io.BytesIO()
    expected = {}
    # The web server rebuilds its compressed copy only when a file's date changes.
    now = int(time.time())
    with tarfile.open(fileobj=buffer, mode="w") as archive:
        for name in SITE_FILES:
            data = (folder / name).read_bytes()
            expected[name] = hashlib.sha256(data).hexdigest()
            info = tarfile.TarInfo(name)
            info.size, info.mode, info.mtime = len(data), 0o644, now
            archive.addfile(info, io.BytesIO(data))
    return buffer.getvalue(), expected


def upload_files(root):
    archive, expected = site_archive(root)
    output = command(["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", HOST, remote_script()], root, archive)
    actual = {line.split()[1].lstrip("*"): line.split()[0] for line in output.splitlines() if line.strip()}
    if actual != expected:
        raise PublishError("The files on the server do not match the local build. Publish again.")


def download(url):
    request = urllib.request.Request(url, headers={"User-Agent": "volleyball-status", "Accept-Encoding": "gzip"})
    with urllib.request.urlopen(request, timeout=20) as response:
        data = response.read()
        return gzip.decompress(data) if response.headers.get("Content-Encoding") == "gzip" else data


def page_version(html):
    found = re.search(r"v(\d+\.\d+\.\d+) \u00b7 Updated", html.decode("utf-8", "replace"))
    return found.group(1) if found else None


def visitor_copy(fetch):
    """Read the live files as a browser does, without what Cloudflare adds."""
    page = fetch(URL + "index.html")
    page = re.sub(rb'<meta name="agent:[^"]*" content="[^"]*">', b"", page)
    page = re.sub(rb"<script>(?:(?!</script>).)*?__CF\$cv\$params.*?</script>", b"", page, flags=re.DOTALL)
    page = re.sub(rb"<script[^>]*static\.cloudflareinsights\.com[^>]*></script>\r?\n?", b"", page)
    files = {"index.html": page}

    # Cloudflare keeps old copies under the plain names, so ask for the fingerprinted ones.
    def get(name, referrer):
        tag = re.search(re.escape(name.encode()) + rb"\?v=\w+", files[referrer])
        files[name] = fetch(URL + (tag.group().decode() if tag else name))

    get("app.js", "index.html")
    get("styles.css", "index.html")
    get("engine.js", "app.js")
    get("data/season.json", "index.html")
    return files


def iso(moment):
    return moment.astimezone(UTC).isoformat(timespec="seconds")


def http_date(value):
    if not value:
        return None
    moment = parsedate_to_datetime(value)
    # 1970 means the server was given no date, not a real one.
    return iso(moment) if moment.year > 2000 else None


def last_updated(key):
    """When GitHub got its last commit, or when the live page file was written."""
    try:
        if key == "github":
            return iso(datetime.fromisoformat(json.loads(download(COMMITS))[0]["commit"]["committer"]["date"]))
        request = urllib.request.Request(URL + "index.html", method="HEAD", headers={"User-Agent": "volleyball-status"})
        with urllib.request.urlopen(request, timeout=20) as response:
            return http_date(response.headers.get("Last-Modified"))
    except (OSError, ValueError, LookupError):
        return None


def status(root, fetch=download, updated=last_updated):
    """Compare the public files on GitHub and the live site with this computer."""
    def same_newlines(data):
        return data.replace(b"\r\n", b"\n")

    folder = root / "deploy" / "volleyball"
    local = {name: same_newlines((folder / name).read_bytes()) for name in SITE_FILES}
    mine = page_version(local["index.html"])
    result = {"local": mine, "updated": iso(datetime.fromtimestamp((folder / "index.html").stat().st_mtime, UTC))}
    for key, base in (("github", GITHUB), ("live", URL)):
        try:
            files = visitor_copy(fetch) if key == "live" else {name: fetch(base + name) for name in SITE_FILES}
            theirs = {name: same_newlines(data) for name, data in files.items()}
        except OSError:
            result[key] = {"version": None, "state": "could not check", "updated": None}
            continue
        found = page_version(theirs["index.html"])
        if theirs == local:
            state = "matches"
        elif found and mine and found != mine:
            state = "older" if [int(n) for n in found.split(".")] < [int(n) for n in mine.split(".")] else "newer"
        else:
            state = "different files"
        result[key] = {"version": found, "state": state, "updated": updated(key)}
    return result


def publish(root, draft, token, run=build_and_test, upload=upload_files, validate=check_season):
    result = preview(root, draft, validate)
    if result["problems"]:
        raise PublishError(result["problems"][0])
    if result["token"] != token:
        raise PublishError("The data changed after you reviewed it. Click Publish again.")
    base, season = candidate(root, draft)
    original = {name: (root / name).read_bytes() for name in TRACKED}
    try:
        if season != base:
            text = json.dumps(season, indent=2, ensure_ascii=False) + "\n"
            if b"\r\n" in original["data/season.json"]:
                text = text.replace("\n", "\r\n")
            (root / "data/season.json").write_bytes(text.encode("utf-8"))
            bump(root, result["changes"])
        run(root)
    except Exception:
        for name, data in original.items():
            (root / name).write_bytes(data)
        run(root)
        raise
    try:
        upload(root)
    except PublishError as error:
        raise PublishError(f"Saved and rebuilt, but the upload failed. Click Publish again. {error}") from error
    return {"version": version(root), "target": URL}
