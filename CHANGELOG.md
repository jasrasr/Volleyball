# Changelog

## 0.1.4 — 2026-12-31
- Deployment documentation update: standalone manual upload only; retire the redundant website sync script. No application version change.
- Add visible subtitles and descriptive titles for standings and schedule columns.
- Document each public column in the README.

## 0.1.3 — 2026-12-31
- Remove the featured-team tile, special team highlighting and hard-coded default team.
- Explain Elo in the standings and forecasts; league rankings still use game winning percentage.

## 0.1.2 — 2026-12-31
- Added a loopback-only local launcher with OS-selected free port and automatic browser opening.
- Persisted local draft outside the repository across random ports.
- Documented reviewed public-only mirror to website/volleyball.

## 0.1.1 — 2026-12-31
- Added deploy/volleyball/ with upload-ready, read-only public website files.
- Added a deterministic public build script with a public-data allowlist.
- Documented jasr.me subdirectory deployment; no server-side admin or automatic deployment configured.

## 0.1.0 — 2026-12-31
- Seed 2027 league divisions, team numbers, venue list and confirmed rules.
- Standings, featured team, placement/playoff forecasts and best-of-five simulator.
- Fixture entry, score validation, browser draft persistence, JSON import/export and dated snapshots.
- Equal preseason rating, win-percentage standings, seeded Monte Carlo, and no invented results.
- Pending official schedule, tiebreakers, bracket, and team-name verification.
