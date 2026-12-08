"""Download each destination's Wikipedia article (plain text), for its short history in the app.

Writes data/raw/history/<id>.json. Existing files are kept unless --refresh is given.

    python -I pipeline/fetch_history.py [--refresh] [destination ids...]

Text: Wikipedia contributors, CC BY-SA 4.0.
"""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "pipeline" / "destinations.json"
RAW = ROOT / "data" / "raw" / "history"
API = "https://en.wikipedia.org/w/api.php"
USER_AGENT = "ghumo-data-pipeline/0.3 (personal travel prototype)"
# Wikipedia titles where they differ from the destination name.
TITLES = {"alleppey": "Alappuzha", "coorg": "Kodagu district", "gokarna": "Gokarna, Karnataka",
          # the plain names are "may refer to" pages
          "manali": "Manali, Himachal Pradesh", "bir": "Bir, Himachal Pradesh", "puri": "Puri (city)", "puducherry": "Pondicherry",
          "diu": "Diu, India", "mandu": "Mandu, Madhya Pradesh"}


def fetch(title):
    params = {"action": "query", "prop": "extracts|info|pageprops", "ppprop": "disambiguation", "explaintext": "1", "exsectionformat": "wiki",
              "redirects": "1", "titles": title, "format": "json", "formatversion": "2"}
    req = urllib.request.Request(API + "?" + urllib.parse.urlencode(params), headers={"User-Agent": USER_AGENT})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                page = json.loads(resp.read())["query"]["pages"][0]
            break
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 4:  # 429: too many requests, so wait and try again
                raise
            time.sleep(15 * 2**attempt)
    if page.get("missing") or not page.get("extract"):
        raise ValueError(f"no Wikipedia article called {title!r}")
    if "disambiguation" in page.get("pageprops", {}):
        raise ValueError(f"{title!r} is a 'may refer to' page: add the right title to TITLES")
    return {"title": page["title"], "url": "https://en.wikipedia.org/wiki/" + urllib.parse.quote(page["title"].replace(" ", "_")),
            "fetched": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "text": page["extract"]}


def main(argv):
    refresh = "--refresh" in argv
    only = [a for a in argv if not a.startswith("--")]
    RAW.mkdir(parents=True, exist_ok=True)
    for dest in json.loads(CONFIG.read_text(encoding="utf-8"))["destinations"]:
        if only and dest["id"] not in only:
            continue
        out = RAW / f'{dest["id"]}.json'
        if out.exists() and not refresh:
            print(f'{dest["id"]}: kept existing', flush=True)
            continue
        try:
            article = fetch(TITLES.get(dest["id"], dest["name"]))
        except Exception as e:  # keep going; the app works without history
            print(f'{dest["id"]}: FAILED ({e})', flush=True)
            continue
        out.write_text(json.dumps(article, ensure_ascii=False), encoding="utf-8")
        print(f'{dest["id"]}: {article["title"]} ({len(article["text"]):,} characters)', flush=True)
        time.sleep(4)  # Wikipedia limits how fast anonymous clients may ask


if __name__ == "__main__":
    main(sys.argv[1:])
