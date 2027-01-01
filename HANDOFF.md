# Volleyball handoff

Updated 2027-01-01 Eastern

## State

Version 0.1.31. Node tests (36) and Python tests (3) pass; ESLint and ruff clean.
**Nothing since v0.1.4 is committed, pushed or uploaded.** The live site is still v0.1.4.

Added since v0.1.4 (detail in `CHANGELOG.md`): next-game countdown, captains and
rosters with (M)/(F), sub finder with sortable, filterable lists, default Division B #1 and
team #32, 2026 history and past champions, refresh keeps the page, workbook
importer for 2027, drive-time ordering with driving miles.

## Next

- Create the `jasr.me/vb-grace` redirect; the site already links to it.
1. Remove the test games from the local draft (below) before using Export.
2. Check the venue mileage against local knowledge.
3. Commit, then upload `deploy/volleyball/` to jasr.me/volleyball/.
4. When the 2027 schedule arrives: `uv run --with openpyxl python scripts/import-workbook.py file.xlsx --check`, then run without `--check`.

## Local test data

The local draft `~/.volleyball/season-draft.json` overrides `data/season.json` in
the local editor and currently holds 2026 games shifted to 2027 as test data.
`season-draft.before-test.json` beside it is the backup. It is older than the
2027 team names and captains, so restoring it brings back the old labels.
Deleting only the matches whose id starts with `test-` (and setting
`rules.scheduleComplete` to false) keeps the newer labels.

## Rules

- Each change: CHANGELOG entry, version (footer, README), a history line per
  published file in `scripts/build-public.mjs`, then `node scripts/build-public.mjs`.
- New data fields must be added to the allowlist in `scripts/public-season.mjs`.
- Names are first name and last initial. No contact details for anyone.
- Captain-only documents are confidential; never publish their phones or emails.
- An old roster PDF once sat in the public docs folder. Keep rosters in the protected folder.

## Commands

- Local editor: `python scripts/launch-local.py`
- Public preview: `python -m http.server 8000 --bind 127.0.0.1 --directory deploy/volleyball`
- Tests: `node --test tests/*.test.mjs` and `python -B -m unittest discover -s tests`
- Venue miles after a venue change: `python scripts/venue-distances.py`
