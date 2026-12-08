"""Read what travellers need around each destination from one OpenStreetMap file of India, with DuckDB.

The public Overpass servers (fetch_osm.py) are slow and often busy, which is fine for a few cities but not for a
hundred. Instead, this reads India's whole map once (Geofabrik's daily extract, about 1.7 GB) on this computer, and
writes the same four files per destination that fetch_osm.py does, in the same format, so the rest of the pipeline
is unchanged:
    data/raw/osm/<id>.json            places to see, stays, hospitals, clinics, police
    data/raw/osm/<id>.food.json       restaurants and cafes
    data/raw/osm/<id>.street.json     street food, sweet shops, bakeries, ice cream
    data/raw/osm/<id>.services.json   car rental, travel agents, guides, tourist offices, taxi stands
Destinations that already have their files are left alone (unless --refresh).

    curl -L -o data/raw/pbf/india-latest.osm.pbf https://download.geofabrik.de/asia/india-latest.osm.pbf
    .venv/Scripts/python -X utf8 pipeline/osm_from_pbf.py            # only destinations without files
    .venv/Scripts/python -X utf8 pipeline/osm_from_pbf.py --refresh  # all of them
    .venv/Scripts/python -X utf8 pipeline/osm_from_pbf.py matheran kovalam   # these again (after moving their centre)

Needs DuckDB (pip install duckdb, in .venv) and its spatial extension, kept in .venv/duckdb_extensions.
Data: (c) OpenStreetMap contributors, available under the ODbL (openstreetmap.org/copyright).
"""
import json
import math
import sys
import time
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "pipeline" / "destinations.json"
PBF = ROOT / "data" / "raw" / "pbf" / "india-latest.osm.pbf"
RAW = ROOT / "data" / "raw" / "osm"
EXT = ROOT / ".venv" / "duckdb_extensions"

TOURISM = ("attraction", "viewpoint", "museum", "gallery", "zoo", "theme_park", "aquarium", "picnic_site", "camp_site", "caravan_site",
           "hotel", "guest_house", "hostel", "motel", "chalet", "apartment", "alpine_hut", "wilderness_hut")
NATURAL = ("waterfall", "peak", "beach", "cave_entrance", "hot_spring", "cliff")


def q(values):
    return "(" + ", ".join("'" + v + "'" for v in values) + ")"


# The same tag rules as fetch_osm.py's Overpass queries, one SQL condition per layer.
LAYERS = {
    "places": f"""
        tags['tourism'] IN {q(TOURISM)}
        OR tags['leisure'] IN ('resort', 'nature_reserve')
        OR (tags['natural'] IN {q(NATURAL)} AND tags['name'] IS NOT NULL)
        OR (tags['waterway'] = 'waterfall' AND tags['name'] IS NOT NULL)
        OR (tags['historic'] IS NOT NULL AND tags['name'] IS NOT NULL)
        OR (tags['heritage'] IS NOT NULL AND tags['name'] IS NOT NULL)
        OR (tags['boundary'] = 'protected_area' AND tags['name'] IS NOT NULL)
        OR (tags['amenity'] = 'place_of_worship' AND tags['name'] IS NOT NULL AND tags['wikidata'] IS NOT NULL)
        OR tags['amenity'] IN ('hospital', 'clinic', 'police')""",
    "food": "tags['amenity'] IN ('restaurant', 'cafe') AND tags['name'] IS NOT NULL",
    "street": """(tags['amenity'] IN ('fast_food', 'ice_cream', 'food_court') AND tags['name'] IS NOT NULL)
        OR (tags['shop'] IN ('confectionery', 'bakery', 'pastry', 'dairy') AND tags['name'] IS NOT NULL)""",
    "services": """tags['amenity'] IN ('car_rental', 'taxi')
        OR tags['shop'] IN ('travel_agency', 'car_rental')
        OR tags['office'] IN ('travel_agent', 'guide', 'tourism')
        OR (tags['tourism'] = 'information' AND tags['information'] = 'office')""",
}
ANY = " OR ".join("(" + c + ")" for c in LAYERS.values())


def out_path(dest_id, layer):
    return RAW / (f"{dest_id}.json" if layer == "places" else f"{dest_id}.{layer}.json")


def step(con, label, sql):
    t = time.time()
    con.execute(sql)
    print(f"  {label}: {time.time() - t:.0f} s", flush=True)


def build_points(con):
    """Every feature of interest in India, with a point: nodes as they are, ways and relations at the centre of their
    bounding box (as Overpass's "out center" gives)."""
    pbf = str(PBF).replace("\\", "/")
    step(con, "features of interest", f"""
        CREATE TABLE feat AS SELECT kind, id, tags, refs, ref_types, lat, lon
        FROM ST_ReadOSM('{pbf}') WHERE tags IS NOT NULL AND ({ANY})""")
    step(con, "the ways inside relations", f"""
        CREATE TABLE rel_ways AS
        WITH m AS (SELECT id AS rel_id, unnest(refs) AS member, unnest(ref_types) AS mtype FROM feat WHERE kind = 'relation')
        SELECT m.rel_id, w.id AS way_id, w.refs
        FROM ST_ReadOSM('{pbf}') w JOIN m ON w.id = m.member AND m.mtype = 'way' WHERE w.kind = 'way'""")
    step(con, "nodes they need", """
        CREATE TABLE need AS SELECT DISTINCT node FROM (
            SELECT unnest(refs) AS node FROM feat WHERE kind = 'way'
            UNION ALL SELECT unnest(refs) AS node FROM rel_ways)""")
    step(con, "their coordinates", f"""
        CREATE TABLE coords AS SELECT n.id, n.lat, n.lon
        FROM ST_ReadOSM('{pbf}') n WHERE n.kind = 'node' AND n.id IN (SELECT node FROM need)""")
    step(con, "centres", """
        CREATE TABLE points AS
        SELECT 'node' AS kind, id, tags, lat, lon FROM feat WHERE kind = 'node' AND lat IS NOT NULL
        UNION ALL
        SELECT 'way', f.id, any_value(f.tags), (min(c.lat) + max(c.lat)) / 2, (min(c.lon) + max(c.lon)) / 2
        FROM (SELECT id, tags, unnest(refs) AS node FROM feat WHERE kind = 'way') f JOIN coords c ON c.id = f.node GROUP BY f.id
        UNION ALL
        SELECT 'relation', f.id, any_value(f.tags), (min(c.lat) + max(c.lat)) / 2, (min(c.lon) + max(c.lon)) / 2
        FROM feat f JOIN (SELECT rel_id, unnest(refs) AS node FROM rel_ways) r ON r.rel_id = f.id JOIN coords c ON c.id = r.node
        WHERE f.kind = 'relation' GROUP BY f.id""")
    n = con.execute("SELECT count(*) FROM points").fetchone()[0]
    print(f"  {n:,} features with a point", flush=True)


def as_dict(tags):
    """DuckDB gives a MAP as a dict, or (in some versions) as {"key": [...], "value": [...]}."""
    if isinstance(tags, dict) and set(tags) == {"key", "value"} and isinstance(tags["key"], list):
        return dict(zip(tags["key"], tags["value"]))
    return dict(tags or {})


def element(kind, osm_id, tags, lat, lon):
    """In Overpass's JSON shape: nodes carry lat/lon, ways and relations a centre."""
    el = {"type": kind, "id": osm_id}
    if kind == "node":
        el.update(lat=round(lat, 7), lon=round(lon, 7))
    else:
        el["center"] = {"lat": round(lat, 7), "lon": round(lon, 7)}
    el["tags"] = tags
    return el


def write_destination(con, dest, stamp):
    r = dest["radius_km"]
    dlat = r / 111.0
    dlon = r / (111.0 * max(0.2, abs(math.cos(math.radians(dest["lat"])))))
    near = f"""lat BETWEEN {dest['lat'] - dlat} AND {dest['lat'] + dlat} AND lon BETWEEN {dest['lon'] - dlon} AND {dest['lon'] + dlon}
        AND 2 * 6371 * asin(sqrt(pow(sin(radians(lat - {dest['lat']}) / 2), 2)
            + cos(radians({dest['lat']})) * cos(radians(lat)) * pow(sin(radians(lon - {dest['lon']}) / 2), 2))) <= {r}"""
    counts = {}
    for layer, cond in LAYERS.items():
        rows = con.execute(f"SELECT kind, id, tags, lat, lon FROM points WHERE {near} AND ({cond})").fetchall()
        elements = [element(kind, osm_id, as_dict(tags), lat, lon) for kind, osm_id, tags, lat, lon in rows]
        data = {"version": 0.6, "generator": "Ghumo India osm_from_pbf.py (DuckDB)", "elements": elements,
                "ghumo_fetch": {"endpoint": "Geofabrik india-latest.osm.pbf", "layer": layer, "fetched_at": stamp}}
        out_path(dest["id"], layer).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        counts[layer] = len(elements)
    return counts


def main(argv):
    refresh = "--refresh" in argv
    only = [a for a in argv if not a.startswith("--")]
    if not PBF.exists():
        sys.exit(f"Download India's map file first:\n  curl -L -o {PBF.relative_to(ROOT)} https://download.geofabrik.de/asia/india-latest.osm.pbf")
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    if only:
        todo = [d for d in config["destinations"] if d["id"] in only]
    else:
        todo = [d for d in config["destinations"] if refresh or not all(out_path(d["id"], layer).exists() for layer in LAYERS)]
    if not todo:
        print("Every destination has its map files already.")
        return
    print(f"{len(todo)} destinations to read from {PBF.name} ({PBF.stat().st_size / 1e9:.1f} GB)", flush=True)
    RAW.mkdir(parents=True, exist_ok=True)
    EXT.mkdir(parents=True, exist_ok=True)
    con = duckdb.connect(str(ROOT / "data" / "raw" / "pbf" / "work.duckdb"))
    con.execute(f"SET extension_directory = '{str(EXT).replace(chr(92), '/')}'")
    con.execute("INSTALL spatial")
    con.execute("LOAD spatial")
    con.execute("SET preserve_insertion_order = false")
    for t in ("points", "coords", "need", "rel_ways", "feat"):
        con.execute(f"DROP TABLE IF EXISTS {t}")
    build_points(con)
    stamp = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(PBF.stat().st_mtime))
    for d in todo:
        c = write_destination(con, d, stamp)
        print(f'{d["id"]}: ' + ", ".join(f"{k} {v}" for k, v in c.items()), flush=True)
    con.close()


if __name__ == "__main__":
    main(sys.argv[1:])
