#!/usr/bin/env python3
"""Rebuild assets/globe/places.json (the dots on the globe) from an Umami export.

    pip install geonamescache
    python tools/make-globe-data.py path/to/website_event.csv

In Umami: Settings > Export. Use the website_event.csv file from the zip.
A place is counted once per visitor session that started or opened a question on any board
(events: game-start, square-open, board-finished, charade-open, charade-peek).
The file keeps only a city name, country, rough coordinates and a count. No session ids.
Cities geonamescache can't find are in MANUAL below: add a line if the script reports one.
"""
import collections, csv, json, sys, unicodedata
from pathlib import Path
import geonamescache

OUT = Path(__file__).resolve().parent.parent / "assets" / "globe" / "places.json"
PLAY = {"game-start", "square-open", "board-finished", "charade-open", "charade-peek"}
MANUAL = {  # (country, city): (lat, lon), approximate
    ("CA", "Scarborough"): (43.77, -79.26), ("IN", "Attābira"): (21.42, 83.78), ("IN", "Bāmebāri"): (21.5, 83.9),
    ("US", "Lake Saint Louis"): (38.78, -90.78), ("GB", "Kensal Green"): (51.53, -0.22),
    ("US", "Monmouth Junction"): (40.38, -74.54), ("NL", "Muiderberg"): (52.33, 5.15),
    ("US", "Neptune City"): (40.20, -74.03), ("NL", "Haelen"): (51.22, 5.97), ("IN", "Navelim"): (15.27, 73.96),
}

def norm(s):
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()

def main(path):
    index = collections.defaultdict(list)
    for c in geonamescache.GeonamesCache().get_cities().values():
        for n in {norm(c["name"])} | {norm(a) for a in c.get("alternatenames", []) if a}:
            index[(c["countrycode"], n)].append(c)
    played = collections.defaultdict(set)
    with open(path, encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if r["event_type"] == "2" and r["event_name"] in PLAY and r["city"]:
                played[(r["country"], r["region"], r["city"])].add(r["session_id"])
    out, missing = [], []
    for (co, rg, ci), sessions in played.items():
        if (co, ci) in MANUAL:
            lat, lon = MANUAL[(co, ci)]
        else:
            cand = index.get((co, norm(ci)), [])
            if co == "US" and rg:
                cand = [c for c in cand if c["admin1code"] == rg[3:]] or cand
            if not cand:
                missing.append((co, ci)); continue
            best = max(cand, key=lambda c: c["population"])
            lat, lon = best["latitude"], best["longitude"]
        out.append({"city": ci, "country": co, "lat": round(lat, 2), "lon": round(lon, 2), "n": len(sessions)})
    out.sort(key=lambda d: -d["n"])
    OUT.write_text(json.dumps({"places": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(out)} cities in {len({d['country'] for d in out})} countries -> {OUT}")
    if missing:
        print("Not found, add to MANUAL:", missing)

if __name__ == "__main__":
    main(sys.argv[1])
