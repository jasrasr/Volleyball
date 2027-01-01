"""Fill in driving miles and drive minutes between venues in data/season.json.

    python scripts/venue-distances.py [--check]

Addresses are located with the US Census geocoder (OpenStreetMap search if it
has no match) and routed with the public OpenStreetMap (OSRM) service. Only venue addresses and coordinates are sent.
Run it again after adding or moving a venue; values may also be edited by hand.
"""
import argparse
import json
import urllib.parse
import urllib.request
from pathlib import Path

PATH = Path(__file__).resolve().parents[1] / "data" / "season.json"


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "venue-distance-script"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def locate(address):
    query = urllib.parse.urlencode({"address": address, "benchmark": "Public_AR_Current", "format": "json"})
    matches = fetch("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?" + query)["result"]["addressMatches"]
    if not matches:
        query = urllib.parse.urlencode({"q": address, "format": "json", "limit": 1})
        found = fetch("https://nominatim.openstreetmap.org/search?" + query)
        # Only accept a hit on the same house number, not just the street or town.
        number = address.split()[0]
        if not found or not found[0]["display_name"].startswith(number + ","):
            raise SystemExit(f"Address not found: {address}")
        return found[0]["display_name"], float(found[0]["lon"]), float(found[0]["lat"])
    point = matches[0]["coordinates"]
    return matches[0]["matchedAddress"], point["x"], point["y"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="report only")
    args = parser.parse_args()
    raw = PATH.read_bytes()
    season = json.loads(raw)
    points = []
    for venue in season["venues"]:
        matched, lon, lat = locate(venue["address"])
        print(f"{venue['name']}: matched {matched}")
        points.append((lon, lat))
    table = fetch("https://router.project-osrm.org/table/v1/driving/" + ";".join(f"{lon:.6f},{lat:.6f}" for lon, lat in points) + "?annotations=distance,duration")
    for i, venue in enumerate(season["venues"]):
        others = [(j, other["name"]) for j, other in enumerate(season["venues"]) if i != j]
        venue["miles"] = {name: round(table["distances"][i][j] / 1609.344, 1) for j, name in others}
        venue["minutes"] = {name: round(table["durations"][i][j] / 60) for j, name in others}
        print(venue["name"], "->", ", ".join(f"{name} {miles}" for name, miles in sorted(venue["miles"].items(), key=lambda x: x[1])))
    if not args.check:
        text = json.dumps(season, indent=2, ensure_ascii=False) + "\n"
        PATH.write_bytes(text.replace("\n", "\r\n" if b"\r\n" in raw else "\n").encode())
        print("Wrote data/season.json. Now run: node scripts/build-public.mjs")


if __name__ == "__main__":
    main()
