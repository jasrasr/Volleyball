import datetime
import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("importer", Path(__file__).resolve().parents[1] / "scripts" / "import-workbook.py")
importer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(importer)


def row(**cells):
    out = [None] * 40
    for name, value in cells.items():
        column = 0
        for letter in name:
            column = column * 26 + ord(letter) - 64
        out[column - 1] = value
    return out


class ParseTest(unittest.TestCase):
    def test_standings_schedule_results_scrimmage_and_playoffs(self):
        day = datetime.datetime
        six = datetime.time(18, 30)
        rows = [
            row(B="2027 Volleyball Winter League Schedule Standings"),
            row(A="B1 DIVISION"),
            row(A=1, B=32, C="Aces (Grace Ch.)", K="Pat Example", O=3, Q=1),
            row(H="2027 Volleyball Winter League Match Scores"),
            row(B="Cross of Hope Church", H="Grace Church"),
            row(A=day(2027, 1, 7), B=six, C="Teams:", D="32-", E=27, H=six, I="Teams:", J="28-", K=29),
            row(C="Wins:", D=1, E=3, I="Wins:"),
            row(B="week 1= scrimmage for all but uBB"),
            row(A=day(2027, 1, 14), B=six, C="Teams:", D="32-", E=27, H=six, I="Teams:", J="28-", K=29),
            row(C="Wins:", D=3, E=1, I="Wins:"),
            row(A=day(2027, 4, 22), B=six, C="Teams:", D="32-", E=28),
            row(A="Playoffs", C="Wins:", D=3, E=0),
        ]
        book = importer.parse(rows)
        self.assertEqual(book["year"], 2027)
        self.assertEqual(book["divisions"]["B #1"], [{"number": 32, "name": "Aces", "captain": "Pat Example", "wins": 3, "losses": 1}])
        found = [(m["date"], m["home"], m["away"], m["venue"], m["phase"], m["wins"], m["scrimmage_except"]) for m in book["matches"]]
        self.assertEqual(found, [
            ("2027-01-07", 32, 27, "Cross of Hope Church", "regular", [1, 3], ["uBB"]),
            ("2027-01-07", 28, 29, "Grace Church", "regular", None, ["uBB"]),
            ("2027-01-14", 32, 27, "Cross of Hope Church", "regular", [3, 1], None),
            ("2027-01-14", 28, 29, "Grace Church", "regular", None, None),
            ("2027-04-22", 32, 28, "Cross of Hope Church", "final", [3, 0], None),
        ])

    def test_current_season_fills_names_and_fixtures_and_keeps_manual_entries(self):
        season = {"season": 2027, "teams": [{"id": n, "name": f"Team {n}", "division": "B #1"} for n in (27, 28, 29, 32)],
                  "matches": [{"id": "hand", "date": "2027-03-04", "home": 27, "away": 28}]}
        match = {"time": "18:30", "venue": "Grace Church", "phase": "regular", "scrimmage_except": None}
        book = {"year": 2027, "divisions": {"B #1": [{"number": 32, "name": "Aces", "captain": "", "wins": 0, "losses": 0}]},
                "matches": [dict(match, date="2027-01-14", home=32, away=27, wins=[3, 1]),
                            dict(match, date="2027-01-21", home=28, away=29, wins=None)]}
        self.assertEqual(importer.apply(season, book), [])
        importer.apply(season, book)
        self.assertEqual(season["teams"][3]["name"], "Aces")
        self.assertEqual([(m["id"][:2], m.get("status"), m.get("wins")) for m in season["matches"]],
                         [("ha", None, None), ("wb", "completed", [3, 1]), ("wb", "scheduled", None)])


if __name__ == "__main__":
    unittest.main()
