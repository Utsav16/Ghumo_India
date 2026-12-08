"""Download what the Food tab says about each dish and each destination's cuisine: a short Wikipedia summary and the
article's lead photo from Wikimedia Commons, with its author and licence.

Reads pipeline/food.json. Writes data/raw/food/<slug>.json (summary, source, photo credit) and public/food/<slug>.<ext>
(about 640 px wide). Existing files are kept unless --refresh is given.

    python -I pipeline/fetch_food.py [--refresh]

Text: Wikipedia contributors, CC BY-SA 4.0. Photos: each with its own licence (shown in the app).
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
CONFIG = ROOT / "pipeline" / "food.json"
RAW = ROOT / "data" / "raw" / "food"
OUT = ROOT / "public" / "food"
USER_AGENT = "ghumo-data-pipeline/0.3 (personal travel prototype)"
WIDTH = 640
FREE = re.compile(r"^(cc[ -]by|cc0|public domain|pd|gfdl|attribution)", re.I)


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
    time.sleep(1)
    return json.loads(get(base + "?" + urllib.parse.urlencode(params)))


def slug(title):
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")


def clean(text, sentences=3, limit=520):
    text = re.sub(r"\s*\([^()]*(?:pronounced|IPA|listen|lit\.|Hindi:|Urdu:|Sanskrit:|Marathi:|Malayalam:|Kannada:|Konkani:|Tamil:|Bengali:|Punjabi:)[^()]*\)", "", text)
    text = re.sub(r"\s*\([^()]*[ऀ-෿][^()]*\)", "", text)  # bracketed names in Indian scripts
    text = re.sub(r"\s*(?:[A-Z][a-z]+ )?pronunciation: \[[^\]]*\]", "", text)
    text = re.sub(r"\s*\[[^\]]*\]", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z])", text)
    out = ""
    for p in parts[:sentences]:
        if out and len(out) + len(p) > limit:
            break
        out = (out + " " + p).strip()
    return out


SEASON = re.compile(r"\b(summers?|winters?|monsoons?|rainy season|Christmas|Onam|Vishu|Holi|Teej|Ganesh[a]?|Diwali|Shraavana|Ramzan|Ramadan|Eid)\b", re.I)


def season_sentence(text):
    """The first sentence of the article's introduction that ties the dish to a season or festival, if any."""
    for s in re.split(r"(?<=[.!?])\s+(?=[A-Z])", re.sub(r"\s+", " ", text)):
        if SEASON.search(s):
            return clean(s, 1, 240)
    return ""


def pages(titles):
    """Summaries and lead images for many titles at once (20 per request), following redirects."""
    found = {}
    for i in range(0, len(titles), 20):
        batch = titles[i:i + 20]
        data = api("https://en.wikipedia.org/w/api.php", action="query", prop="extracts|pageimages|info|pageprops", exintro="1", explaintext="1",
                   exlimit="20", piprop="name", inprop="url", ppprop="disambiguation", redirects="1", titles="|".join(batch))
        q = data["query"]
        alias = {r["from"]: r["to"] for r in q.get("redirects", [])}
        alias.update({n["from"]: n["to"] for n in q.get("normalized", [])})
        # A "may refer to" page is not about the dish: treat it as not found.
        by_title = {p["title"]: p for p in q["pages"] if not p.get("missing") and "disambiguation" not in p.get("pageprops", {})}
        for t in batch:
            target = t
            for _ in range(3):
                target = alias.get(target, target)
            p = by_title.get(target)
            if p and p.get("extract"):
                found[t] = {"title": p["title"], "url": p.get("fullurl", ""), "extract": clean(p["extract"]), "image": p.get("pageimage"),
                            "season": season_sentence(p["extract"])}
    return found


def images(files):
    info = {}
    for i in range(0, len(files), 40):
        batch = files[i:i + 40]
        data = api("https://commons.wikimedia.org/w/api.php", action="query", prop="imageinfo", iiprop="url|extmetadata|mime",
                   iiurlwidth=str(WIDTH), titles="|".join("File:" + f for f in batch))
        for p in data["query"]["pages"]:
            if "imageinfo" not in p:
                continue
            ii = p["imageinfo"][0]
            meta = ii.get("extmetadata", {})
            text = lambda k: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(meta.get(k, {}).get("value", "")))).strip()
            info[p["title"][5:].replace("_", " ")] = {
                "mime": ii.get("mime", ""), "thumb": ii.get("thumburl") or ii.get("url"), "page": ii.get("descriptionurl", ""),
                "author": text("Artist")[:120] or "Unknown author", "license": text("LicenseShortName") or "see source",
                "licenseUrl": meta.get("LicenseUrl", {}).get("value", ""),
            }
    return info


def main(argv):
    sys.stdout.reconfigure(encoding="utf-8")
    refresh = "--refresh" in argv
    config = json.loads(CONFIG.read_text(encoding="utf-8"))["destinations"]
    RAW.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    wanted = []  # every candidate title, in order
    for d in config.values():
        for t in d["cuisine"] + [t for dish in d["dishes"] for t in dish.get("wiki", [])]:
            if t not in wanted:
                wanted.append(t)
    todo = [t for t in wanted if refresh or not (RAW / f"{slug(t)}.json").exists()]
    print(f"{len(wanted)} titles, {len(todo)} to fetch", flush=True)
    found = pages(todo) if todo else {}
    missing = [t for t in todo if t not in found]
    files = sorted({f["image"] for f in found.values() if f.get("image")})
    meta = images(files) if files else {}
    for t, f in found.items():
        photo = None
        m = meta.get((f["image"] or "").replace("_", " "))
        if m and m["mime"] in ("image/jpeg", "image/png", "image/webp") and FREE.search(m["license"]):
            ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[m["mime"]]
            name = f"{slug(t)}.{ext}"
            try:
                (OUT / name).write_bytes(get(m["thumb"]))
                photo = {"src": "food/" + name, "author": m["author"], "license": m["license"], "licenseUrl": m["licenseUrl"], "page": m["page"]}
                time.sleep(0.5)
            except Exception as e:  # keep going; a dish can do without a photo
                print(f"  photo failed for {t}: {e}", flush=True)
        (RAW / f"{slug(t)}.json").write_text(json.dumps({**f, "photo": photo, "fetched": time.strftime("%Y-%m-%d")}, ensure_ascii=False, indent=1),
                                            encoding="utf-8")
        print(f"{t} -> {f['title']}{'' if photo else ' (no free photo)'}", flush=True)
    for t in missing:
        print(f"{t}: NOT FOUND on Wikipedia", flush=True)


if __name__ == "__main__":
    main(sys.argv[1:])
