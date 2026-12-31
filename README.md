# Volleyball 2027

Season tracker for 54 teams across seven divisions, highlighting Acing I.T. (#32, B #1). Version 0.1.0 is a standalone, responsive, dependency-free web application suitable for shared hosting or GitHub Pages.

## Run locally

From this directory:

```sh
python -m http.server 8000
```

Open http://localhost:8000. Run calculation tests with `node --test` (Node 20+). No npm installation required.

## Updating the league

1. Choose the division. In Schedule & results, add the official fixtures with date, time, venue and teams.
2. Mark a fixture completed to enter each game score. The regular-season night must have four games. A playoff series ends immediately when one side wins three.
3. Choose Data and check **Complete regular-season schedule verified** only after all remaining fixtures across the league are entered.
4. After each weekly results update, save a snapshot. Export season JSON and replace `data/season.json` in the repository with the reviewed export. This publishes shared data on the next deployment.
5. Browser drafts persist locally; after a new shared dataset is published, export any outstanding edits before resetting local changes. Import/export supports transferring data between devices.

The Data page is a local editing utility, not an authenticated multi-user admin system. Public viewers can change their own browser copy but cannot change the repository. No public upload endpoint or secrets are included.

## Rules and source limitations

- Season starts January 7, 2027. Thursdays 6:30, 7:50 or 9:10 PM; last two weeks of April season reserved for semifinals/finals (exact dates pending).
- Four games/night against the same team; official ranking by individual-game winning percentage, not nightly record. Equal percentages share displayed rank; official tiebreakers pending.
- Bye weeks need no fixture. Postponed fixtures remain pending; canceled fixtures are excluded.
- Top half of divisions qualify (27 spots). Best-of-five single-elimination playoff series. Bracket/seeding rules pending, so championship probabilities are **not** fabricated.
- Seven divisions, 54 numbered teams and six venues. Team labels are preliminary transcriptions; unclear labels use team numbers. Team #32 is verified. No player names, contact information, or source roster PDFs are included.
- No previous-season results: each team starts on equal Elo 1500. Before a complete schedule, show neutral preseason probabilities only; after any results but before the complete schedule, placement forecasts are unavailable.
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
