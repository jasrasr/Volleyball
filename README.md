# Volleyball 2027

Season tracker for 54 teams across seven divisions, with equal presentation for every team. Version 0.1.4 is a standalone, responsive, dependency-free web application suitable for shared hosting or GitHub Pages.

## Dashboard column guide

### Standings and forecasts

| Column | Subtitle | Meaning |
|---|---|---|
| Rank | Division position | Official position by regular-season game winning percentage. Equal percentages share a rank until tiebreakers are confirmed. |
| Team | Number & name | League team number and team name. |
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
| Teams | Opponents | Home and away teams playing the fixture. |
| Phase | Season stage | Regular season, semifinal or final. |
| Status | Fixture state | Scheduled, completed, postponed or cancelled. |
| Results | Game scores | Individual game scores in home–away order. A dash means no recorded scores. |

## Run locally

From this directory:

```sh
python scripts/launch-local.py
```

The launcher binds to loopback and selects a free port automatically, prints the URL, and opens the browser. Add `--no-open` to disable automatic browser launch. Stop with Ctrl+C. Run calculation tests with `node --test` (Node 20+). No npm installation required.

## Updating the league

1. Choose the division. In Schedule & results, add the official fixtures with date, time, venue and teams.
2. Mark a fixture completed to enter each game score. The regular-season night must have four games. A playoff series ends immediately when one side wins three.
3. Choose Data and check **Complete regular-season schedule verified** only after all remaining fixtures across the league are entered.
4. After each weekly results update, save a snapshot. Export season JSON and replace `data/season.json` in the repository with the reviewed export. This publishes shared data on the next deployment.
5. Drafts saved by the launcher persist in `~/.volleyball/season-draft.json` across random ports. Existing fixed-port browser drafts must be exported from the old browser session and imported once into the new editor; after a new shared dataset is published, export any outstanding edits before resetting local changes. Import/export supports transferring data between devices.

The Data page is a local editing utility, not an authenticated multi-user admin system. Public viewers can change their own browser copy but cannot change the repository. No public upload endpoint or secrets are included.

## Rules and source limitations

- Season starts January 7, 2027. Thursdays 6:30, 7:50 or 9:10 PM; last two weeks of April season reserved for semifinals/finals (exact dates pending).
- Four games/night against the same team; official ranking by individual-game winning percentage, not nightly record. Equal percentages share displayed rank; official tiebreakers pending.
- Bye weeks need no fixture. Postponed fixtures remain pending; canceled fixtures are excluded.
- Top half of divisions qualify (27 spots). Best-of-five single-elimination playoff series. Bracket/seeding rules pending, so championship probabilities are **not** fabricated.
- Seven divisions, 54 numbered teams and six venues. Team labels are preliminary transcriptions; unclear labels use team numbers. Team #32 is verified. No player names, contact information, or source roster PDFs are included.
- No previous-season results: each team starts on equal Elo 1500. Elo estimates relative strength for forecasts only; rankings still use official winning percentage. Before a complete schedule, show neutral preseason probabilities only; after any results but before the complete schedule, placement forecasts are unavailable.
- Once schedule is complete, run seeded 10,000-trial Monte Carlo per selected division with Elo probabilities and a modest shared nightly-form adjustment. Ties during simulation are randomized until the league publishes tiebreakers. Elo uses one batch update per night to avoid overcounting correlated games; K=24 is a tunable initial assumption. This is a model estimate, not official standings or a guarantee.
- Bounds are win-percentage extremes given remaining games, not mathematically proven playoff clinches. Official bracket simulation, detailed strength of schedule, weekly comparison chart, calibrated prediction accuracy, and authentication are future improvements.

## Files

- `data/season.json`: versioned shared season data, fixtures and snapshots
- `engine.mjs`: validation, game stats, Elo, percentage ranks and forecasts
- `index.html`, `app.mjs`, `styles.css`: responsive dashboard and local data editor
- `tests/engine.test.mjs`: calculation tests
- `CHANGELOG.md`: release notes

## Deploy to jasr.me/volleyball/

Upload the **contents** of [deploy/volleyball/](deploy/volleyball/) to the site's
document-root subdirectory named `volleyball` (for example, `public_html/volleyball/`
if that is the correct document root for jasr.me). Keep the `data/` directory intact.

The deployment folder is a read-only public dashboard. Browser-local editing,
fixture entry and the Data navigation are disabled; it reads the published JSON.
The separate source application remains the local editor. This is not yet a
server-side authenticated admin panel.

To regenerate the upload folder when the source or season data changes:

```powershell
node .\scripts\build-public.mjs
node --test
```

Commit the generated files after review. The build uses an explicit public data
allowlist and uses ordinary .js module extensions for shared web hosting.
Never upload the entire repo or source rosters. A manual upload needs no webhook;
GitHub Actions with narrowly scoped SFTP credentials can automate publication later.

## Website mirror

The public-only bundle is mirrored to [jasrasr/website/volleyball](https://github.com/jasrasr/website/tree/main/volleyball) by reviewed commits/PRs, allowing its existing Hostinger deployment to publish at [jasr.me/github/volleyball/](https://jasr.me/github/volleyball/). The user may later copy it to /volleyball/ manually. The Volleyball repo remains the source of truth; rebuild and sync the public bundle whenever source or results change. No new webhook or automated cross-repo credential is configured. Do not copy the editor, launcher or draft into website.

For subsequent local syncs, from the Volleyball checkout (PowerShell example):

```powershell
node .\scripts\sync-website.mjs ..\website
```

The script verifies the destination Git remote, refuses uncommitted changes under
`volleyball/`, rebuilds the public bundle, and copies only the five published files.
It does not commit, push, or overwrite the website mirror's project metadata.
Review the diff and open a website PR to trigger the normal deployment after merge.

Launcher integration test:

```powershell
python -m unittest discover -s tests -p 'test_*.py'
```
