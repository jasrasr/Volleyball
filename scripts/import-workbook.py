"""Load the league's "Standings" workbook into data/season.json.

    uv run --with openpyxl python scripts/import-workbook.py "Standings 2027 VB.xlsx" [--check]

A workbook for the current season fills in team names, the schedule and results.
An earlier season is stored as history. Games won per side are recorded; the
workbook has no point scores. --check reports without writing.
"""
import argparse
import datetime
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIVISIONS = {"UBB": "uBB", "BB1": "BB #1", "BB2": "BB #2", "B1": "B #1", "B2": "B #2", "C+": "C+", "C": "C"}
VENUES = {
    "cross": "Cross of Hope Church", "grace": "Grace Church", "christ": "Christ Church",
    "parma": "Parma Park Church of God", "royal": "Royal Redeemer Lutheran Church",
    "n.o.": "North Olmsted Evangelical Friends Church",
}


def cell(row, index):
    return row[index] if 0 <= index < len(row) else None


def texts(row):
    return [v for v in row if isinstance(v, str)]


def parse(rows):
    title = next((t for row in rows for t in texts(row) if "Standings" in t), "")
    year = int(re.search(r"20\d\d", title)[0])
    start = next(i for i, row in enumerate(rows) if any("Match Scores" in t for t in texts(row)))

    divisions, current = {}, None
    for row in rows[:start]:
        heading = re.match(r"(\S+) DIVISION", str(cell(row, 0) or ""))
        if heading:
            current = DIVISIONS[heading[1].upper()]
            divisions[current] = []
        elif current and isinstance(cell(row, 0), (int, float)):
            # Columns: B team number, C name, K captain, O wins, Q losses.
            divisions[current].append({
                "number": int(row[1]),
                "name": re.sub(r"\s*\([^()]*(Ch|Church|CoG)[^()]*\)\s*$", "", str(row[2])).strip(),
                "captain": str(cell(row, 10) or "").strip(),
                "wins": int(cell(row, 14) or 0),
                "losses": int(cell(row, 16) or 0),
            })

    venues, matches, playoff_days, scrimmages, day = [], [], set(), {}, None
    for i in range(start, len(rows)):
        row = rows[i]
        headers = [(c, VENUES[v.split()[0].lower()]) for c, v in enumerate(row)
                   if isinstance(v, str) and v.split() and v.split()[0].lower() in VENUES]
        if len(headers) > 1:
            venues = headers
        if isinstance(cell(row, 0), datetime.datetime):
            day = row[0].date().isoformat()
        elif str(cell(row, 0)).strip().lower() == "playoffs":
            playoff_days.add(day)
        for text in texts(row):
            note = re.search(r"scrimmage for all but (\S+)", text)
            if note:
                scrimmages[day] = [note[1]]
        for label, value in enumerate(row):
            if value != "Teams:" or day is None:
                continue
            when = cell(row, label - 1)
            venue = next((name for c, name in reversed(venues) if c <= label), "")
            for c in (label + 1, label + 3):
                home = re.fullmatch(r"\s*(\d+)\s*-\s*", str(cell(row, c) or ""))
                away = cell(row, c + 1)
                if not home or not isinstance(away, (int, float)):
                    continue
                below = rows[i + 1] if i + 1 < len(rows) else []
                won = [cell(below, c), cell(below, c + 1)]
                won = [int(x) for x in won] if all(isinstance(x, (int, float)) for x in won) else None
                matches.append({
                    "date": day, "time": when.strftime("%H:%M") if hasattr(when, "strftime") else "",
                    "venue": venue, "home": int(home[1]), "away": int(away),
                    "wins": won if won and sum(won) else None,
                })

    final_day = max(playoff_days, default=None)
    for m in matches:
        m["phase"] = "regular" if m["date"] not in playoff_days else "final" if m["date"] == final_day else "semifinal"
        m["scrimmage_except"] = scrimmages.get(m["date"])
    return {"year": year, "divisions": divisions, "matches": matches}


def finished(m):
    won = m["wins"]
    if not won:
        return False
    return sum(won) == 4 if m["phase"] == "regular" else max(won) == 3 and min(won) < 3


def apply(season, book):
    """Update season data in place and return warnings."""
    warnings = []
    division_of = {t["number"]: d for d, teams in book["divisions"].items() for t in teams}
    played = [m for m in book["matches"] if not (m["scrimmage_except"] and division_of.get(m["home"]) not in m["scrimmage_except"])]
    for m in played:
        if m["wins"] and not finished(m):
            warnings.append(f"{m['date']} {m['home']}-{m['away']}: incomplete result {m['wins']}, not counted")
    if book["year"] != season["season"]:
        history = season.setdefault("history", {})
        history[str(book["year"])] = {
            "updated": max((m["date"] for m in played if finished(m)), default=""),
            "divisions": [{"id": d, "teams": teams} for d, teams in book["divisions"].items()],
            "matches": [{k: m[k] for k in ("date", "time", "venue", "home", "away", "phase", "wins")} for m in played if finished(m)],
        }
        return warnings

    teams = {t["id"]: t for t in season["teams"]}
    for division, listed in book["divisions"].items():
        for entry in listed:
            team = teams.get(entry["number"])
            if not team or team["division"] != division:
                warnings.append(f"team {entry['number']} is not in {division} here; name not updated")
            elif entry["name"]:
                team["name"], team["nameNeedsVerification"] = entry["name"], False
    # Rows imported earlier are replaced; fixtures typed in by hand are kept.
    kept = [m for m in season["matches"] if not m["id"].startswith("wb-")]
    taken = {(m["date"], frozenset((m["home"], m["away"]))) for m in kept}
    for m in played:
        home, away = teams.get(m["home"]), teams.get(m["away"])
        where = f"{m['date']} {m['home']}-{m['away']}"
        if not home or not away or home["division"] != away["division"]:
            warnings.append(f"{where}: unknown team or two divisions, skipped")
            continue
        if (m["date"], frozenset((m["home"], m["away"]))) in taken:
            warnings.append(f"{where}: already entered by hand, workbook row skipped")
            continue
        entry = {"id": f"wb-{m['date']}-{m['time'].replace(':', '')}-{m['home']}-{m['away']}",
                 **{k: m[k] for k in ("date", "time", "venue", "home", "away", "phase")},
                 "status": "completed" if finished(m) else "scheduled", "games": []}
        if finished(m):
            entry["wins"] = m["wins"]
        kept.append(entry)
    season["matches"] = kept
    return warnings


def shorten(season):
    """Keep first name and last initial only, matching shortName() in engine.mjs."""
    def short(name):
        text = re.sub(r"\([^)]*\)", " ", name).strip()
        suffix = re.search(r"[ ,]+(Jr|Sr)\.?$", text, re.IGNORECASE)
        if suffix:
            text = text[:suffix.start()]
        parts = [p for p in re.split(r"[\s,]+", text) if p]
        result = f"{parts[0]} {parts[-1][0].upper()}." if len(parts) > 1 else "".join(parts)
        return f"{result} {suffix[1]}." if suffix else result
    for year in season.get("history", {}).values():
        for division in year["divisions"]:
            for team in division["teams"]:
                team["captain"] = short(team["captain"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--check", action="store_true", help="report only")
    args = parser.parse_args()
    import openpyxl
    sheet = openpyxl.load_workbook(args.workbook, data_only=True).worksheets[0]
    book = parse([[c.value for c in row] for row in sheet.iter_rows()])
    path = ROOT / "data" / "season.json"
    raw = path.read_bytes()
    season = json.loads(raw)
    warnings = apply(season, book)
    shorten(season)
    print(f"{book['year']}: {sum(map(len, book['divisions'].values()))} teams, {len(book['matches'])} matches read")
    for warning in warnings:
        print("  " + warning)
    if not args.check:
        text = json.dumps(season, indent=2, ensure_ascii=False) + "\n"
        path.write_bytes(text.replace("\n", "\r\n" if b"\r\n" in raw else "\n").encode())
        print("Wrote data/season.json. Now run: node scripts/build-public.mjs")


if __name__ == "__main__":
    main()
