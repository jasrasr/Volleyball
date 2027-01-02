# Volleyball 2027

Season tracker for 54 teams across seven divisions, with equal presentation for every team. Version 0.1.55 is a standalone, responsive, dependency-free web application suitable for shared hosting or GitHub Pages.

## Dashboard column guide

### Standings and forecasts

| Column | Subtitle | Meaning |
|---|---|---|
| Rank | Division position | Official position by regular-season game winning percentage. Equal percentages share a rank until tiebreakers are confirmed. |
| Team | Number & name | League team number and team name. Hover to see the captain, when one is recorded. |
| GP | Games played | Completed regular-season individual games, W + L. |
| W | Games won | Number of regular-season individual games won. |
| L | Games lost | Number of regular-season individual games lost. |
| Win % | Win rate | W / GP × 100; undefined before any games are played. |
| Elo | Strength rating | Forecast-only team strength rating, starting at 1,500. Updated according to results relative to expected performance; never used for official standings. |
| Playoff | Qualify chance | Estimated probability of finishing in the qualifying half of the division; 50% neutral baseline before results and schedule. |

A dash means a value is unavailable. Forecasts are estimates, not official standings.

### Schedule & results

| Column | Subtitle | Meaning |
|---|---|---|
| Date | Game night | Date and scheduled start time. |
| Teams | Opponents | The two teams playing the match. |
| Phase | Season stage | Regular season, semifinal or final. |
| Status | Match state | Scheduled, completed, postponed or cancelled. |
| Results | Game scores | Who won the match and by how many games, then each score in the same order as the teams. A dash means no result. |

## Find a sub

Pick a team to see two lists. The sub list shows names from the team's own division or lower (uBB, BB, B, C+, C from highest to lowest; #1 and #2 are the same level, and a sub listed for two levels is available at either). The second shows the players on other teams in the same division or lower that are not playing at an overlapping time (games last 80 minutes) with the team's next posted game. Teams with no game that night are listed only once the schedule is marked complete. Teams from churches other than Grace show only the captain because their players are not known. No contact details are stored or published. Other teams open with your division level first, then each lower level in turn. Within a level the order is same location, then shortest drive time to your game, then later start times before earlier ones; players not playing that night come right after same location at your level, and last at lower levels. Driving miles and estimated drive minutes (no traffic) between venues are stored in `data/season.json` (`venues[].miles`, `minutes`); the order uses drive time. After adding or moving a venue, run `python scripts/venue-distances.py` (it sends venue addresses and coordinates to public Census and OpenStreetMap services), then rebuild; you can also edit a value by hand. Click any column heading in either list to sort it, and again to reverse. The Preferred priority button restores the default order of other teams. The boxes under the headings filter each column (names by any part, other columns by value), and filters combine. Add sub names on the Data page.

## 2026 history and loading 2027

The History page lists 2023–2026 division champions (from gracecma.org/volleyball; edit `champions` in `data/season.json` to add a year) and shows final standings, the division playoff champion, the combined BB or B league final and every counted result for the selected division. It does not change 2027 ratings.

Load the league's "Standings" workbook (same layout as 2026) with:

```powershell
uv run --with openpyxl python scripts/import-workbook.py "C:\path\Standings 2027 VB.xlsx" --check
uv run --with openpyxl python scripts/import-workbook.py "C:\path\Standings 2027 VB.xlsx"
node scripts/build-public.mjs
```

`--check` only reports. A 2027 workbook fills team names, the schedule and games won; importing again replaces the earlier imported rows and keeps matches typed in by hand. Rosters and captains are not changed. Afterwards, mark the schedule complete on the Data page once every remaining match is in, and reset the local draft so it does not hide the import.

The address records the page, division and team, so refreshing or bookmarking returns to the same view.

The **Dark mode** switch in the header is remembered in each browser. Until it is used, the page follows the device setting.

## Publish changes

1. Run `python scripts/launch-local.py` and make your changes.
2. On the **Data** page, click **Publish to jasr.me**, review the list and confirm.

Publish saves your draft to `data/season.json`, rebuilds `deploy/volleyball/`, runs the tests and uploads the five site files over SSH. When the data changed, it also bumps the version, changelog and file history. It refuses while test games are in the draft, and it never deletes anything on the server or touches `docs/`. It needs Node, and key login for the `hostinger` SSH alias. Commit afterwards to keep GitHub current; the repository is public.

The Data page shows whether this computer, GitHub and the live site hold the same files. The live page shows a short notice when GitHub has a newer version than the site; to do that, a visitor's browser reads the public `index.html` from GitHub.

For a notice such as a canceled night, type it in the banner box on the **Data** page, click **Save banner**, then **Publish**. It is public and stays until you **Clear** it and publish again.

## Run locally

From this directory:

```sh
python scripts/launch-local.py
```

The launcher binds to loopback and selects a free port automatically, prints the URL, and opens the browser. Add `--no-open` to disable automatic browser launch. Stop with Ctrl+C. Run calculation tests with `node --test` (Node 20+). No npm installation required.

## Updating the league

1. Choose the division. In Schedule & results, add the official matches with date, time, venue and teams.
2. Mark a match completed to enter each game score. The regular-season night must have four games. A playoff series ends immediately when one side wins three.
3. Choose Data and check **Complete regular-season schedule verified** only after all remaining matches across the league are entered.
4. After each weekly results update, save a snapshot. Then use **Publish** (above). Export season JSON is still there for backups and moving data between computers.
5. Drafts saved by the launcher persist in `~/.volleyball/season-draft.json` across random ports. Existing fixed-port browser drafts must be exported from the old browser session and imported once into the new editor; after a new shared dataset is published, export any outstanding edits before resetting local changes. Import/export supports transferring data between devices.

The Data page is a local editing utility, not an authenticated multi-user admin system. Public viewers can change their own browser copy but cannot change the repository. No public upload endpoint or secrets are included.

## Rules and source limitations

- Season starts January 7, 2027. Thursdays 6:30, 7:50 or 9:10 PM, 80 minutes each (two sites use 7:00, 8:15, 8:30 or 9:35 PM); some teams play double-headers; last two weeks of April season reserved for semifinals/finals (exact dates pending). The dashboard shows "Season starts Jan 7" through January 7, then "Next game" with the coming Thursday and a countdown, and "Season complete" after April. It assumes a game every Thursday and does not read the schedule, so skipped weeks are not reflected.
- Four games/night against the same team; official ranking by individual-game winning percentage, not nightly record. Equal percentages share displayed rank; official tiebreakers pending.
- Bye weeks need no match. Postponed matches remain pending; canceled matches are excluded.
- Top half of divisions qualify (27 spots). Best-of-five single-elimination playoff series. Bracket/seeding rules pending, so championship probabilities are **not** fabricated.
- Seven divisions, 54 numbered teams and six venues. Team names come from the league's 2027 teams listing. Seven teams from other churches have a captain but no roster. Team captain names are optional, entered on the Data page and published on the public dashboard. Team rosters and the sub list come from the 2027 team listing and hold first names and last initials only. Rosters list the captain first, then players A–Z by first name, each marked (M) male or (F) female, as are subs; each captain is shown in bold blue. No contact information or source roster PDFs are included.
- No previous-season results: each team starts on equal Elo 1500. Elo estimates relative strength for forecasts only; rankings still use official winning percentage. Before a complete schedule, show neutral preseason probabilities only; after any results but before the complete schedule, placement forecasts are unavailable.
- Once schedule is complete, run seeded 10,000-trial Monte Carlo per selected division with Elo probabilities and a modest shared nightly-form adjustment. Ties during simulation are randomized until the league publishes tiebreakers. Elo uses one batch update per night to avoid overcounting correlated games; K=24 is a tunable initial assumption. This is a model estimate, not official standings or a guarantee.
- Bounds are win-percentage extremes given remaining games, not mathematically proven playoff clinches. Official bracket simulation, detailed strength of schedule, weekly comparison chart, calibrated prediction accuracy, and authentication are future improvements.

## Files

- `data/season.json`: versioned shared season data, matches and snapshots
- `engine.mjs`: validation, game stats, Elo, percentage ranks and forecasts
- `index.html`, `app.mjs`, `styles.css`: responsive dashboard and local data editor
- `tests/engine.test.mjs`: calculation tests
- `CHANGELOG.md`: release notes

## Deploy to jasr.me/volleyball/

Upload the **contents** of [deploy/volleyball/](deploy/volleyball/) to the site's
document-root subdirectory named `volleyball` (for example, `public_html/volleyball/`
if that is the correct document root for jasr.me). Keep the `data/` directory intact.

The deployment folder is a read-only public dashboard. Browser-local editing,
match entry and the Data navigation are disabled; it reads the published JSON.
The separate source application remains the local editor. This is not yet a
server-side authenticated admin panel.

To regenerate the upload folder when the source or season data changes:

```powershell
node .\scripts\build-public.mjs
node --test
```

For every change, bump the version in `index.html` and this file, add a `CHANGELOG.md` entry, and add a line to the file history in `scripts/build-public.mjs` for each published file that changed.

Commit the generated files after review. The build uses an explicit public data
allowlist and uses ordinary .js module extensions for shared web hosting.
Never upload the entire repo or source rosters. A manual upload needs no webhook;
GitHub Actions with narrowly scoped SFTP credentials can automate publication later.

## Deployment workflow

The standalone [Volleyball site](https://jasr.me/volleyball/) is the only
public deployment. Rebuild and test the public bundle, then manually upload
the five files under `deploy/volleyball/` to the standalone directory on
Hostinger. The source repository remains the sole source of truth. The
`jasrasr/website` repository contains only a catalogue entry and redirect
for the old /github/volleyball/ URL; do not mirror application files there.
No additional webhook or cross-repository sync is needed.

Launcher integration test:

```powershell
python -m unittest discover -s tests -p 'test_*.py'
```
