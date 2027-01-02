# Changelog

## 0.1.55 — 2027-01-02
- Publish league data: announcement.

## 0.1.54 — 2027-01-02
- Load the 2027 schedule (378 matches) and final rosters, and mark the schedule complete.
- Match form: offer the later start times the schedule uses, and allow double-headers.

## 0.1.53 — 2027-01-02
- Offer only the 6:30, 7:50 and 9:10 PM start times for a match.

## 0.1.52 — 2027-01-01
- Show Game 5 only for semifinals and finals.
- Colour the winner's score box in dark mode too.
- Local editor: stop the browser keeping old page files.

## 0.1.51 — 2027-01-01
- Show each match result as games won and lost, in the form and the results list.

## 0.1.50 — 2027-01-01
- Put each game's two scores in their own box.

## 0.1.49 — 2027-01-01
- Label the score boxes with each team's number.
- Highlight the winner of each game.

## 0.1.48 — 2027-01-01
- Show "Team 1" and "Team 2" instead of home and away.

## 0.1.47 — 2027-01-01
- Use "match" instead of "fixture" in the site's wording.

## 0.1.46 — 2027-01-01
- Fix the version table reporting "different files" for a live site that matches.

## 0.1.45 — 2027-01-01
- Publish league data: announcement.

## 0.1.44 — 2027-01-01
- Show the update date and time in the version table.

## 0.1.43 — 2027-01-01
- Add an announcement banner, set on the Data page and shown on every page.

## 0.1.42 — 2027-01-01
- Data page: compare this computer, GitHub and the live site.
- Live site: show a short notice when GitHub has a newer version.

## 0.1.41 — 2027-01-01
- Make the sub list Remove buttons smaller.

## 0.1.40 — 2027-01-01
- Publish league data: other league data changed.

## 0.1.39 — 2027-01-01
- Fix Publish leaving visitors on the old page: uploaded files now carry the current date.

## 0.1.38 — 2027-01-01
- Publish league data: games removed.

## 0.1.37 — 2027-01-01
- Fix the live site showing old styles after a publish: script and style addresses now carry a fingerprint.

## 0.1.36 — 2027-01-01
- Publish league data: games added.

## 0.1.35 — 2027-01-01
- Add a Publish button to the local Data page: saves the data, rebuilds, tests and uploads the site files.

## 0.1.34 — 2027-01-01
- Ask for confirmation before removing a sub.

## 0.1.33 — 2027-01-01
- Add a Dark mode switch, remembered in each browser; follows the device setting until used.

## 0.1.32 — 2027-01-01
- Add `deploy/volleyball/docs/` for team review files; git ignores everything in it except `.gitkeep`.

## 0.1.31 — 2027-01-01
- Add league links to the schedule sheet, standings sheet and Grace Church volleyball.

## 0.1.30 — 2027-01-01
- Add a Preferred priority button that restores the default order of other teams.

## 0.1.29 — 2026-12-31
- Your division level now ranks ahead of every lower level, before location or drive time.

## 0.1.28 — 2026-12-31
- Rank players not playing that night right after same location, unless they are from a lower division.

## 0.1.27 — 2026-12-31
- Note that teams from churches other than Grace show only the captain.

## 0.1.26 — 2026-12-31
- Filter each column in both sub finder lists, with a row count and Clear filters.

## 0.1.25 — 2026-12-31
- Remove straight-line miles from the sub finder and the saved venue data.

## 0.1.24 — 2026-12-31
- Order other teams by drive time instead of driving miles.

## 0.1.23 — 2026-12-31
- Show estimated drive minutes and straight-line miles beside driving miles.

## 0.1.22 — 2026-12-31
- Players from other teams: after same location, the shortest drive to the game comes next, then later and earlier start times. Driving miles are shown.
- Store driving miles between the six venues; `scripts/venue-distances.py` refreshes them.
- Add `HANDOFF.md`.

## 0.1.21 — 2026-12-31
- Preferred order for other teams: same location, then later games before earlier ones.

## 0.1.20 — 2026-12-31
- Players from other teams open sorted by preference: same location, then closest start time.

## 0.1.19 — 2026-12-31
- Record gender for the seven captains whose teams have no roster.

## 0.1.18 — 2026-12-31
- Update all 54 team names from the 2027 teams listing.
- Add captains for the seven teams from other churches, shown where there is no roster.

## 0.1.17 — 2026-12-31
- Find a sub: sort either list by any column, including M/F.
- "Players from other teams" now lists each player, not just the team and captain.

## 0.1.16 — 2026-12-31
- Refreshing keeps the current page, division and team.

## 0.1.15 — 2026-12-31
- Subs listed for two levels (for example C+/C) are now offered to teams at the lower level too.

## 0.1.14 — 2026-12-31
- Correct the 2026 C+ team name to Pleasant Valley Church in history.

## 0.1.13 — 2026-12-31
- History page lists 2023–2026 division champions; the tab is now named History.

## 0.1.12 — 2026-12-31
- 2026 history shows the combined league final alongside the division champion.

## 0.1.11 — 2026-12-31
- Add a 2026 history page: final standings, playoff champion and results by division.
- Add scripts/import-workbook.py to load team names, schedule and results from the league workbook.
- Accept results recorded as games won, and offer the later start times.

## 0.1.10 — 2026-12-31
- Sub finder: teams whose game overlaps (for example 8:15 against 7:50) are no longer listed as free.

## 0.1.9 — 2026-12-31
- Select team #32 by default when Division B #1 is shown.

## 0.1.8 — 2026-12-31
- Standings footnote explains that hovering on a team shows its captain.

## 0.1.7 — 2026-12-31
- Show gender as (M) or (F), with a footnote on rosters and the sub list.

## 0.1.6 — 2026-12-31
- Show M/F on rosters and the sub list, and ask for it when adding a sub.

## 0.1.5 — 2026-12-31
- Replace "Season starts" with "Next game" and a day countdown from January 8; show "Season complete" after April.
- Add team rosters: captain first in bold blue, then players A–Z by first name, with captain hover on team names.
- Store and publish first names and last initials only.
- Add a Find a sub view: the sub list and free teams from the same level or lower. No contact details.
- Default to Division B #1.
- Fix lint findings (unused variables and imports, test import spacing).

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
