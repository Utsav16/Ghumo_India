"""Download one photo per destination from Wikimedia Commons: the lead image of its Wikipedia article.

Writes public/photos/<id>.jpg (about 1000 px wide) and data/raw/photos/<id>.json (author, licence, source page),
so every photo can be credited. Existing photos are kept unless --refresh is given.

    python -I pipeline/fetch_photos.py [--refresh] [destination ids...]

Each photo keeps its own licence (usually CC BY-SA or CC BY); the credit is shown next to it in the app.
"""
import html
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "pipeline" / "destinations.json"
RAW = ROOT / "data" / "raw" / "photos"
OUT = ROOT / "public" / "photos"
USER_AGENT = "ghumo-data-pipeline/0.3 (personal travel prototype)"
TITLES = {"alleppey": "Alappuzha", "coorg": "Kodagu district", "gokarna": "Gokarna, Karnataka",
          # the plain names are "may refer to" pages
          "manali": "Manali, Himachal Pradesh", "bir": "Bir, Himachal Pradesh", "puri": "Puri (city)", "puducherry": "Pondicherry",
          "diu": "Diu, India", "mandu": "Mandu, Madhya Pradesh"}
# Use another article's lead photo where the destination's own is a map, a collage, or not suitable for a travel card.
PHOTO_ARTICLE = {"delhi": "Humayun's Tomb", "goa": "Palolem Beach", "varanasi": "Dashashwamedh Ghat",
                 # collages, maps, office parks and street scenes swapped for the place travellers come to see
                 "mysuru": "Mysore Palace", "prayagraj": "Triveni Sangam", "warangal": "Thousand Pillar Temple", "mahabalipuram": "Shore Temple",
                 "konark": "Konark Sun Temple", "diu": "Diu Fortress", "mandu": "Jahaz Mahal", "hyderabad": "Charminar",
                 "kolkata": "Victoria Memorial, Kolkata", "bengaluru": "Bangalore Palace", "pune": "Shaniwar Wada", "guwahati": "Kamakhya Temple",
                 "bhubaneswar": "Lingaraja Temple", "bhopal": "Taj-ul-Masajid", "patna": "Golghar", "kohima": "Kohima War Cemetery",
                 "sundarbans": "Sundarbans National Park", "wayanad": "Chembra Peak", "nainital": "Naini Lake", "srinagar": "Dal Lake",
                 "chennai": "Kapaleeshwarar Temple", "coimbatore": "Adiyogi Shiva statue", "mangaluru": "Kadri Manjunath Temple",
                 "visakhapatnam": "Ramakrishna Beach"}
WIDTH = 1000


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                return resp.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 4:
                raise
            time.sleep(15 * 2**attempt)


def api(base, **params):
    params.update(format="json", formatversion="2")
    return json.loads(get(base + "?" + urllib.parse.urlencode(params)))


def lead_image(title):
    page = api("https://en.wikipedia.org/w/api.php", action="query", prop="pageimages|pageprops", piprop="name", ppprop="disambiguation",
               titles=title, redirects="1")
    if "disambiguation" in page["query"]["pages"][0].get("pageprops", {}):
        return None  # a "may refer to" page has no photo of the place
    name = page["query"]["pages"][0].get("pageimage")
    return "File:" + name if name else None


def file_info(file_title, width=WIDTH):
    data = api("https://commons.wikimedia.org/w/api.php", action="query", titles=file_title, prop="imageinfo",
               iiprop="url|extmetadata|mime", iiurlwidth=str(width))
    page = data["query"]["pages"][0]
    if "imageinfo" not in page:
        return None
    ii = page["imageinfo"][0]
    meta = ii.get("extmetadata", {})
    text = lambda k: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(meta.get(k, {}).get("value", "")))).strip()
    return {
        "file": page["title"], "mime": ii.get("mime", ""), "thumb": ii.get("thumburl") or ii.get("url"),
        "page": ii.get("descriptionurl", ""), "author": text("Artist")[:120] or "Unknown author",
        "license": text("LicenseShortName") or "see source", "licenseUrl": meta.get("LicenseUrl", {}).get("value", ""),
    }


HERO = ["agra", "udaipur", "varanasi", "alleppey", "goa", "coorg", "jodhpur"]  # landscapes for the home page's moving hero
HERO_WIDTH = 1600


def hero(refresh):
    """Larger copies of some destination photos (the same files and credits), for full-screen use on wide screens."""
    out = OUT / "hero"
    out.mkdir(parents=True, exist_ok=True)
    for did in HERO:
        meta = RAW / f"{did}.json"
        if not meta.exists():
            print(f"{did}: no photo yet; run without --hero first", flush=True)
            continue
        if (out / f"{did}.jpg").exists() and not refresh:
            print(f"{did}: kept existing hero photo", flush=True)
            continue
        info = file_info(json.loads(meta.read_text(encoding="utf-8"))["file"], HERO_WIDTH)
        if info and info["mime"] == "image/jpeg":
            (out / f"{did}.jpg").write_bytes(get(info["thumb"]))
            print(f"{did}: hero photo {info['file']}", flush=True)
        time.sleep(4)


def main(argv):
    refresh = "--refresh" in argv
    if "--hero" in argv:
        hero(refresh)
        return
    only = [a for a in argv if not a.startswith("--")]
    RAW.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for dest in json.loads(CONFIG.read_text(encoding="utf-8"))["destinations"]:
        if only and dest["id"] not in only:
            continue
        if (OUT / f'{dest["id"]}.jpg').exists() and (RAW / f'{dest["id"]}.json').exists() and not refresh:
            print(f'{dest["id"]}: kept existing', flush=True)
            continue
        try:
            file_title = lead_image(PHOTO_ARTICLE.get(dest["id"]) or TITLES.get(dest["id"], dest["name"]))
            info = file_info(file_title) if file_title else None
            if not info or info["mime"] not in ("image/jpeg", "image/png", "image/webp"):
                print(f'{dest["id"]}: no usable photo ({file_title})', flush=True)
                continue
            (OUT / f'{dest["id"]}.jpg').write_bytes(get(info["thumb"]))
            (RAW / f'{dest["id"]}.json').write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")
            print(f'{dest["id"]}: {info["file"]} · {info["author"]} · {info["license"]}', flush=True)
        except Exception as e:  # keep going; the app works without photos
            print(f'{dest["id"]}: FAILED ({e})', flush=True)
        time.sleep(4)


if __name__ == "__main__":
    main(sys.argv[1:])
