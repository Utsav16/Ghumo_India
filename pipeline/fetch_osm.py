"""Download what travellers need around each destination from OpenStreetMap (Overpass API).

Four downloads per destination, kept small so the shared public servers can answer them:
    data/raw/osm/<id>.json            places to see, stays, hospitals, clinics, police
    data/raw/osm/<id>.food.json       restaurants and cafes
    data/raw/osm/<id>.street.json     street food, sweet shops, bakeries, ice cream (for the Food tab)
    data/raw/osm/<id>.services.json   car rental, travel agents, guides, tourist offices, taxi stands

Files that already exist are kept unless --refresh is given, so an interrupted run can simply be
started again.

    python -I pipeline/fetch_osm.py                 # fetch what is missing
    python -I pipeline/fetch_osm.py --refresh       # fetch everything again
    python -I pipeline/fetch_osm.py jaipur goa      # only these destinations

Data: (c) OpenStreetMap contributors, available under the ODbL (openstreetmap.org/copyright).
"""
import http.client
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "pipeline" / "destinations.json"
RAW = ROOT / "data" / "raw" / "osm"

# Public Overpass servers, tried in turn. All of them are sometimes at capacity.
ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]
USER_AGENT = "ghumo-data-pipeline/0.2 (personal travel prototype)"
TOURISM = "attraction|viewpoint|museum|gallery|zoo|theme_park|aquarium|picnic_site|camp_site|caravan_site|hotel|guest_house|hostel|motel|chalet|apartment|alpine_hut|wilderness_hut"
NATURAL = "waterfall|peak|beach|cave_entrance|hot_spring|cliff"

LAYERS = {
    "places": """
  nwr{near}["tourism"~"^({tourism})$"];
  nwr{near}["leisure"~"^(resort|nature_reserve)$"];
  nwr{near}["natural"~"^({natural})$"]["name"];
  nwr{near}["waterway"="waterfall"]["name"];
  nwr{near}["historic"]["name"];
  nwr{near}["heritage"]["name"];
  nwr{near}["boundary"="protected_area"]["name"];
  nwr{near}["amenity"="place_of_worship"]["name"]["wikidata"];
  nwr{near}["amenity"~"^(hospital|clinic|police)$"];""",
    "food": """
  nwr{near}["amenity"~"^(restaurant|cafe)$"]["name"];""",
    "street": """
  nwr{near}["amenity"~"^(fast_food|ice_cream|food_court)$"]["name"];
  nwr{near}["shop"~"^(confectionery|bakery|pastry|dairy)$"]["name"];""",
    "services": """
  nwr{near}["amenity"="car_rental"];
  nwr{near}["shop"~"^(travel_agency|car_rental)$"];
  nwr{near}["office"~"^(travel_agent|guide|tourism)$"];
  nwr{near}["tourism"="information"]["information"="office"];
  nwr{near}["amenity"="taxi"];""",
}
# Big cities can be too much for one "places" query: then it is asked for in these two halves and merged.
HALVES = {
    "sights": """
  nwr{near}["tourism"~"^(attraction|viewpoint|museum|gallery|zoo|theme_park|aquarium|picnic_site)$"];
  nwr{near}["leisure"="nature_reserve"];
  nwr{near}["natural"~"^({natural})$"]["name"];
  nwr{near}["waterway"="waterfall"]["name"];
  nwr{near}["historic"]["name"];
  nwr{near}["heritage"]["name"];
  nwr{near}["boundary"="protected_area"]["name"];
  nwr{near}["amenity"="place_of_worship"]["name"]["wikidata"];""",
    "stays_help": """
  nwr{near}["tourism"~"^(camp_site|caravan_site|hotel|guest_house|hostel|motel|chalet|apartment|alpine_hut|wilderness_hut)$"];
  nwr{near}["leisure"="resort"];
  nwr{near}["amenity"~"^(hospital|clinic|police)$"];""",
}


def build_query(dest, layer):
    """A destination can be limited to one state (area_iso, e.g. IN-KA), so that a wide circle does not
    pull in places across the state border."""
    around = f'(around:{int(dest["radius_km"] * 1000)},{dest["lat"]},{dest["lon"]})'
    area = f'area["ISO3166-2"="{dest["area_iso"]}"]->.region;\n' if dest.get("area_iso") else ""
    near = ("(area.region)" if area else "") + around
    body = {**LAYERS, **HALVES}[layer].format(near=near, tourism=TOURISM, natural=NATURAL)
    return f"[out:json][timeout:300];\n{area}({body}\n);\nout center tags;"


def post(endpoint, query):
    body = urllib.parse.urlencode({"data": query}).encode()
    req = urllib.request.Request(endpoint, data=body, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=360) as resp:
        data = json.loads(resp.read())
    if "elements" not in data:
        raise ValueError("no 'elements' in response")
    if data.get("remark"):  # Overpass reports timeouts and memory errors here
        raise ValueError("server remark: " + data["remark"][:200])
    return data


def fetch(query):
    errors = []
    for attempt in range(4):
        for endpoint in ENDPOINTS:
            try:
                return post(endpoint, query), endpoint
            except (OSError, urllib.error.URLError, http.client.HTTPException, ValueError) as e:
                errors.append(f"{endpoint}: {type(e).__name__}: {e}")
        wait = 20 * 2**attempt
        print(f"    all servers busy, retrying in {wait}s", flush=True)
        time.sleep(wait)
    raise RuntimeError("Overpass failed:\n  " + "\n  ".join(errors[-6:]))


def main(argv):
    refresh = "--refresh" in argv
    only = [a for a in argv if not a.startswith("--")]
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    RAW.mkdir(parents=True, exist_ok=True)
    failed = []
    for dest in config["destinations"]:
        if only and dest["id"] not in only:
            continue
        for layer in LAYERS:
            out = RAW / (f'{dest["id"]}.json' if layer == "places" else f'{dest["id"]}.{layer}.json')
            if out.exists() and not refresh:
                print(f'{dest["id"]} {layer}: kept existing {out.name}', flush=True)
                continue
            print(f'{dest["id"]} {layer}: querying Overpass (radius {dest["radius_km"]} km)', flush=True)
            try:
                data, endpoint = fetch(build_query(dest, layer))
            except RuntimeError as e:
                if layer != "places":
                    print(f'{dest["id"]} {layer}: FAILED, run the script again later\n  {e}', flush=True)
                    failed.append(f'{dest["id"]} {layer}')
                    continue
                print(f'{dest["id"]} places: too big for one request, asking in two halves', flush=True)
                try:
                    parts = [fetch(build_query(dest, half)) for half in HALVES]
                except RuntimeError as e2:
                    print(f'{dest["id"]} places: FAILED, run the script again later\n  {e2}', flush=True)
                    failed.append(f'{dest["id"]} places')
                    continue
                seen, merged = set(), []
                for part, _ in parts:
                    for el in part["elements"]:
                        key = (el["type"], el["id"])
                        if key not in seen:
                            seen.add(key)
                            merged.append(el)
                data, endpoint = {**parts[0][0], "elements": merged}, " + ".join(sorted({p[1] for p in parts}))
            data["ghumo_fetch"] = {"endpoint": endpoint, "layer": layer, "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
            out.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            print(f'{dest["id"]} {layer}: {len(data["elements"])} elements from {endpoint}', flush=True)
            time.sleep(5)  # be gentle with the shared servers
    if failed:
        sys.exit("Not downloaded: " + ", ".join(failed))


if __name__ == "__main__":
    main(sys.argv[1:])
