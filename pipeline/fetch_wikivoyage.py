"""Download the Wikivoyage travel guide text for each destination.

Writes data/raw/wikivoyage/<id>.json (plain text with "== Section ==" headings, as returned by the API).
Existing files are kept unless --refresh is given.

    python -I pipeline/fetch_wikivoyage.py [--refresh] [destination ids...]

Text: Wikivoyage contributors, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "pipeline" / "destinations.json"
RAW = ROOT / "data" / "raw" / "wikivoyage"
API = "https://en.wikivoyage.org/w/api.php"
USER_AGENT = "ghumo-data-pipeline/0.2 (personal travel prototype)"


def fetch(title):
    params = {
        "action": "query", "prop": "extracts|info|revisions", "rvprop": "timestamp", "explaintext": "1",
        "exsectionformat": "wiki", "redirects": "1", "titles": title, "format": "json", "formatversion": "2",
    }
    req = urllib.request.Request(API + "?" + urllib.parse.urlencode(params), headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read())
    page = data["query"]["pages"][0]
    if page.get("missing") or not page.get("extract"):
        raise ValueError(f"no Wikivoyage article called {title!r}")
    return {
        "title": page["title"],
        "url": "https://en.wikivoyage.org/wiki/" + urllib.parse.quote(page["title"].replace(" ", "_")),
        "revised": page.get("revisions", [{}])[0].get("timestamp", ""),
        "fetched": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "text": page["extract"],
    }


def main(argv):
    refresh = "--refresh" in argv
    only = [a for a in argv if not a.startswith("--")]
    RAW.mkdir(parents=True, exist_ok=True)
    for dest in json.loads(CONFIG.read_text(encoding="utf-8"))["destinations"]:
        if (only and dest["id"] not in only) or not dest.get("wikivoyage"):
            continue
        out = RAW / f'{dest["id"]}.json'
        if out.exists() and not refresh:
            print(f'{dest["id"]}: kept existing {out.name}')
            continue
        try:
            article = fetch(dest["wikivoyage"])
        except Exception as e:  # keep going; the app works without tips
            print(f'{dest["id"]}: FAILED ({e})')
            continue
        out.write_text(json.dumps(article, ensure_ascii=False), encoding="utf-8")
        print(f'{dest["id"]}: {article["title"]} ({len(article["text"]):,} characters)')
        time.sleep(1)


if __name__ == "__main__":
    main(sys.argv[1:])
