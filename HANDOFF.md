# Volleyball handoff

Updated 2027-01-01 Eastern

## State

See `CHANGELOG.md` for the current version. Publishing from the local Data page
works (first real run: 0.1.36 on 2027-01-01). Committed and pushed up to 0.1.32;
later work may still be uncommitted, so check `git status`.

## Next

1. Restart the local editor and Publish, so visitors get 0.1.39 or later (the server kept a
   stale compressed page; see CHANGELOG 0.1.39). The test game is already removed.
2. Commit.
3. Check the venue mileage against local knowledge.
4. When the 2027 schedule arrives: `uv run --with openpyxl python scripts/import-workbook.py file.xlsx --check`, then run without `--check`.

The local draft `~/.volleyball/season-draft.json` overrides `data/season.json` in
the local editor. Its 2026 test games were removed on 2027-01-01; a copy with
them is `season-draft.with-test-games.json` beside it.

## Rules

- Each change: CHANGELOG entry, version (footer, README), a history line per
  published file in `scripts/build-public.mjs`, then `node scripts/build-public.mjs`.
- New data fields must be added to the allowlist in `scripts/public-season.mjs`.
- Names are first name and last initial. No contact details for anyone.
- Captain-only documents are confidential; never publish their phones or emails.
- `deploy/volleyball/docs/` is for files uploaded by hand. It is public once uploaded.

## Commands

- Publish: **Publish to jasr.me** on the local Data page (`scripts/publish.py`).

- Local editor: `python scripts/launch-local.py`
- Public preview: `python -m http.server 8000 --bind 127.0.0.1 --directory deploy/volleyball`
- Tests: `node --test tests/*.test.mjs` and `python -B -m unittest discover -s tests`
- Venue miles after a venue change: `python scripts/venue-distances.py`
