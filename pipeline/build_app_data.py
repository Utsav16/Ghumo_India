"""Clean the raw downloads and build the app's data files.

Reads  data/raw/osm/<id>[.food|.services].json                  (fetch_osm.py)
       data/raw/wikivoyage/<id>.json                               (fetch_wikivoyage.py)
       data/raw/climate/<id>.json, data/raw/interest/<id>.json     (fetch_seasons.py)
Writes public/data/index.js            destinations, counts and month-by-month seasons (loaded when the app starts)
       public/data/dest-<id>.js        places, food, stays, services, help and tips for one destination (on demand)
       data/processed/places.csv       one row per kept place, for analysis
       data/processed/help.csv         hospitals, clinics, police stations
       data/processed/services.csv     car rental, travel agents, guides, tourist offices, taxi stands
       data/processed/seasons.csv      weather and traveller interest by destination and month
       data/processed/rejected.csv     every dropped row and the reason

    python -I pipeline/build_app_data.py

Data: (c) OpenStreetMap contributors, ODbL. Tips: Wikivoyage contributors, CC BY-SA 4.0.
Weather: Open-Meteo.com, CC BY 4.0. Page views: Wikimedia Foundation.
"""
import csv
import json
import math
import re
import unicodedata
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "pipeline" / "destinations.json"
RAW_OSM = ROOT / "data" / "raw" / "osm"
RAW_WV = ROOT / "data" / "raw" / "wikivoyage"
RAW_CLIMATE = ROOT / "data" / "raw" / "climate"
RAW_INTEREST = ROOT / "data" / "raw" / "interest"
PROCESSED = ROOT / "data" / "processed"
OUT = ROOT / "public" / "data"

INDIC = re.compile(r"[ऀ-෿]")  # Devanagari to Sinhala: covers the scripts used for Indian place names
LATIN = re.compile(r"[A-Za-z]")
CATS = ("nature", "heritage", "sight", "eat", "stay")

STAY = {
    "hotel": "Hotel", "guest_house": "Guest house / homestay", "hostel": "Hostel", "motel": "Motel",
    "chalet": "Cottage", "apartment": "Apartment", "camp_site": "Campsite", "caravan_site": "Campsite",
    "alpine_hut": "Hut", "wilderness_hut": "Hut",
}
NATURE = {"waterfall": "Waterfall", "peak": "Peak", "beach": "Beach", "cave_entrance": "Cave", "hot_spring": "Hot spring", "cliff": "Cliff"}
SIGHT = {"attraction": "Attraction", "museum": "Museum", "gallery": "Art gallery", "zoo": "Zoo", "theme_park": "Theme park",
         "aquarium": "Aquarium", "picnic_site": "Picnic spot"}
HISTORIC = {
    "archaeological_site": "Archaeological site", "ruins": "Ruins", "fort": "Fort", "castle": "Fort / palace",
    "monument": "Monument", "memorial": "Memorial", "temple": "Temple", "wayside_shrine": "Shrine",
    "building": "Historic building", "tomb": "Tomb", "city_gate": "City gate", "tower": "Tower",
    "stone": "Inscribed stone", "mine": "Old mine", "railway": "Railway heritage", "church": "Historic church",
    "mosque": "Historic mosque", "palace": "Palace", "manor": "Haveli / mansion", "house": "Historic house",
}
RELIGION = {"hindu": "Temple", "jain": "Jain temple", "christian": "Church", "muslim": "Mosque", "buddhist": "Buddhist temple",
            "sikh": "Gurdwara"}
SKIP_HISTORIC = {"milestone", "boundary_stone", "benchmark", "survey_point"}

# OSM in India often tags college and community hostels as tourist hostels.
STUDENT_HOSTEL = re.compile(
    r"\b(boys?|girls?|ladies|women'?s|students?|college|university|polytechnic|school|institute|gurukul\w*|bcm|obc|sc/st|govt|"
    r"government|matric|nursing|p\.?\s?g|paying guest|muslim|brahmins?|vokkalig\w*|vakkalig\w*|sankethi|rit|ait|mce|dacg|iit|nit|aiims)\b",
    re.I,
)
FOREST_RESERVE = re.compile(r"\b(reserved?|state|protected)\s+forests?\b", re.I)
NAME_HINTS = [
    (re.compile(r"\b(falls?|waterfalls?|abbe|abbi|jhari)\b", re.I), "nature", "Waterfall"),
    (re.compile(r"\b(view\s?point|sunset point|sunrise point|top view)\b", re.I), "nature", "Viewpoint"),
    (re.compile(r"\bbeach\b", re.I), "nature", "Beach"),
    (re.compile(r"\b(caves?)\b", re.I), "nature", "Cave"),
    (re.compile(r"\b(ghats?)\b", re.I), "heritage", "Ghat"),
    (re.compile(r"\b(temple|mandir|gudi|basadi|church|mosque|masjid|dargah|gurudwara|gurdwara)\b", re.I), "heritage", "Temple / shrine"),
    (re.compile(r"\b(fort|kote|qila|palace|mahal|haveli)\b", re.I), "heritage", "Fort / palace"),
    (re.compile(r"\b(market|bazaar|bazar)\b", re.I), "sight", "Market"),
]
PROTECTED = [("tiger reserve", "Tiger reserve"), ("national park", "National park"), ("bird sanctuary", "Bird sanctuary"),
             ("sanctuary", "Wildlife sanctuary"), ("wls", "Wildlife sanctuary"), ("conservation reserve", "Conservation reserve")]
GENERIC_WORDS = {"temple", "shiva", "siva", "jain", "vaishnava", "palace", "ruins", "ruin", "gopura", "watch", "tower", "small", "old",
                 "fort", "mandapa", "mantapa", "pond", "tank", "gate", "shrine", "view", "point", "viewpoint", "mandir", "hanuman",
                 "ganesh", "durga", "kali", "masjid", "mosque", "church", "ghat", "chhatri", "baori", "stepwell", "tea", "stall",
                 "cafe", "restaurant", "hotel", "dhaba", "canteen", "taxi", "stand", "car", "rental", "rent", "tourist",
                 "information", "office", "travel", "agency", "agent", "tours"}
BIG_FEATURES = {"Beach", "Peak"}

# Wikivoyage sections worth showing, in order: (heading, id, title in the app, character budget)
TIP_SECTIONS = [
    ("Understand", "about", "About", 650),
    ("Get around", "get-around", "Getting around", 1500),
    ("Fees and permits", "fees", "Tickets and fees", 900),
    ("Stay safe", "safe", "Stay safe", 2200),
    ("Respect", "respect", "Local customs", 1100),
    ("Eat", "food", "Food", 700),
]


def km_between(lat1, lon1, lat2, lon2):
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(math.sqrt(a))


def display_names(tags, lang):
    """A name in Latin letters for display, plus the name in the local script when known."""
    name = (tags.get("name") or "").strip()
    en = (tags.get("name:en") or "").strip()
    local = (tags.get("name:" + lang) or tags.get("name:hi") or "").strip() if lang else ""
    if name and LATIN.search(name):
        if INDIC.search(name):  # e.g. "हवा महल Hawa Mahal"
            local = local or " ".join(re.findall(r"[ऀ-෿][ऀ-෿\s]*", name)).strip()
            name = re.sub(r"\s{2,}", " ", INDIC.sub("", name)).strip(" -/()|,")
        display = name
    elif en:
        display = en
        if name and INDIC.search(name):
            local = local or name
    else:
        display = name
    return display, (local if local and local != display and INDIC.search(local) else "")


def protected_label(tags):
    text = (tags.get("protection_title", "") + " " + tags.get("name", "")).lower()
    for key, label in PROTECTED:
        if re.search(r"\b" + re.escape(key) + r"\b", text):
            return label
    return tags.get("protection_title") or "Nature reserve"


def pretty_cuisine(value):
    parts = [p.strip().replace("_", " ") for p in re.split(r"[;,]", value or "") if p.strip()]
    nice = []
    for p in parts:
        p = {"regional": "Local", "indian": "Indian", "north indian": "North Indian", "south indian": "South Indian"}.get(p.lower(), p)
        p = p[:1].upper() + p[1:]
        if p not in nice:
            nice.append(p)
    return ", ".join(nice[:3])


SERVICE_LABELS = {"car_rental": "Car rental", "travel_agent": "Travel agent", "guide": "Tour guide",
                  "info": "Tourist information office", "taxi": "Taxi stand"}


STREET_FOOD = {"fast_food": "Street food", "ice_cream": "Ice cream", "food_court": "Food court"}
FOOD_SHOPS = {"confectionery": "Sweet shop", "bakery": "Bakery", "pastry": "Bakery", "dairy": "Dairy"}


def classify(tags):
    """Return (category, label) or (None, reason)."""
    amenity, tourism, shop, office = tags.get("amenity"), tags.get("tourism"), tags.get("shop"), tags.get("office")
    if amenity in ("hospital", "clinic", "police"):
        return "help", amenity
    if amenity == "car_rental" or shop == "car_rental":
        return "service", "car_rental"
    if shop == "travel_agency" or office == "travel_agent":
        return "service", "travel_agent"
    if office == "guide":
        return "service", "guide"
    if office == "tourism" or (tourism == "information" and tags.get("information") == "office"):
        return "service", "info"
    if amenity == "taxi":
        return "service", "taxi"
    if amenity in ("restaurant", "cafe"):
        return "eat", "Café" if amenity == "cafe" else "Restaurant"
    if amenity in STREET_FOOD:
        return "eat", STREET_FOOD[amenity]
    if shop in FOOD_SHOPS:
        return "eat", FOOD_SHOPS[shop]
    if tourism in STAY or tags.get("leisure") == "resort":
        return "stay", STAY.get(tourism, "Resort")
    natural = tags.get("natural")
    if natural in NATURE:
        return "nature", NATURE[natural]
    if tags.get("waterway") == "waterfall":
        return "nature", "Waterfall"
    if tourism == "viewpoint":
        return "nature", "Viewpoint"
    if tags.get("leisure") == "nature_reserve" or tags.get("boundary") == "protected_area":
        return "nature", protected_label(tags)
    historic = tags.get("historic")
    if historic in SKIP_HISTORIC:
        return None, "minor historic object (" + historic + ")"
    if historic or tags.get("heritage") or amenity == "place_of_worship":
        if amenity == "place_of_worship":
            return "heritage", RELIGION.get(tags.get("religion"), "Place of worship")
        return "heritage", HISTORIC.get(historic, "Historic site")
    if tourism in SIGHT:
        return "sight", SIGHT[tourism]
    return None, "no travel category"


def refine_by_name(cat, sub, name):
    if cat == "sight" and sub == "Attraction":
        for rx, c, s in NAME_HINTS:
            if rx.search(name):
                return c, s
    return cat, sub


def first(value):
    return value.split(";")[0].strip() if value else ""


def tel(value):
    v = re.sub(r"[^\d+]", "", first(value))
    return v if len(v) >= 6 else ""


def website(value):
    v = first(value)
    if not v:
        return ""
    if not re.match(r"^https?://", v, re.I):
        v = "https://" + v
    return v if re.match(r"^https?://[^\s\"'<>]+$", v, re.I) else ""


def info_for(tags, cat, name):
    info = {
        "hours": tags.get("opening_hours", "")[:120],
        "fee": {"yes": "Entry fee", "no": "Free entry"}.get(tags.get("fee", ""), ""),
        "phone": tel(tags.get("phone") or tags.get("contact:phone") or tags.get("mobile") or tags.get("contact:mobile")),
        "web": website(tags.get("website") or tags.get("contact:website")),
        "ele": tags.get("ele", "").replace(" m", "").strip(),
        "stars": tags.get("stars", ""),
        "desc": tags.get("description", "")[:400],
        "wikipedia": tags.get("wikipedia", ""),
        "wikidata": tags.get("wikidata", ""),
        "unesco": "yes" if tags.get("ref:whc") else "",
        "asi": "yes" if tags.get("heritage:operator", "").lower() == "asi" else "",
        "wifi": "yes" if tags.get("internet_access") in ("wlan", "yes", "wifi") else "",
    }
    if cat == "eat":
        info["cuisine"] = pretty_cuisine(tags.get("cuisine", ""))
        if tags.get("brand") or tags.get("brand:wikidata"):
            info["chain"] = "yes"
        diet = tags.get("diet:vegetarian", "")
        if diet == "only" or re.search(r"\bpure\s*veg", name, re.I):
            info["veg"] = "only"
        elif diet == "yes":
            info["veg"] = "yes"
    if not re.match(r"^\d+(\.\d+)?$", info["ele"]):
        info["ele"] = ""
    return {k: v for k, v in info.items() if v}


def norm(name):
    return re.sub(r"[^a-z0-9ऀ-෿]", "", name.lower())


def duplicate_radius_km(row):
    """How close two same-named places must be to count as one. Generic names ("Shiva Temple") and food
    places (chains have many branches) must be almost on top of each other; big features (beaches, peaks)
    are often mapped as a point and an outline."""
    words = re.findall(r"[a-z]+", row["name"].lower())
    if row["cat"] == "eat" or (words and len(words) <= 3 and all(w in GENERIC_WORDS for w in words)):
        return 0.06
    if row["cat"] == "nature" and (row["sub"] in BIG_FEATURES or re.search(r"sanctuary|reserve|park", row["sub"], re.I)):
        return 1.5
    return 0.4


# ---------- Wikivoyage tips ----------
def split_sections(text):
    """[(level, heading, body)] from the plain-text extract ("== Heading ==" lines)."""
    parts, level, heading, buf = [], 1, "", []
    for line in text.splitlines():
        m = re.match(r"^(={2,5})\s*(.+?)\s*\1\s*$", line)
        if m:
            parts.append((level, heading, "\n".join(buf).strip()))
            level, heading, buf = len(m.group(1)), m.group(2), []
        else:
            buf.append(line)
    parts.append((level, heading, "\n".join(buf).strip()))
    return parts


def clip(text, budget):
    if len(text) <= budget:
        return text
    cut = text[:budget]
    end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    return (cut[: end + 1] if end > budget * 0.5 else cut.rsplit(" ", 1)[0]) + " …"


def paragraphs(body):
    out = []
    for p in re.split(r"\n\s*\n|\n", body):
        p = re.sub(r"\s+", " ", p).strip()
        if len(p) >= 25:  # skip stray fragments
            out.append(p)
    return out


def tips_for(dest):
    path = RAW_WV / f'{dest["id"]}.json'
    if not path.exists():
        return None
    article = json.loads(path.read_text(encoding="utf-8"))
    parts = split_sections(article["text"])
    sections = []
    for heading, sid, title, budget in TIP_SECTIONS:
        idx = next((i for i, p in enumerate(parts) if p[1].lower() == heading.lower()), None)
        if idx is None:
            continue
        level = parts[idx][0]
        blocks, used = [], 0
        chunk = [(None, parts[idx][2])]
        subsections = []
        for lv, h, body in parts[idx + 1:]:
            if lv <= level:
                break
            subsections.append((h, body))
        if sid not in ("about", "food"):
            chunk += subsections
        elif not paragraphs(parts[idx][2]) and subsections:  # no opening text: use the first subsection instead
            chunk = [(None, subsections[0][1])]
        for h, body in chunk:
            paras = paragraphs(body)
            if not paras or used >= budget:
                continue
            if h:
                blocks.append({"h": h})
            for p in paras:
                if used >= budget:
                    break
                text = clip(p, budget - used)
                blocks.append({"p": text})
                used += len(text)
        if blocks and "h" in blocks[-1]:
            blocks.pop()
        if any("p" in b for b in blocks):
            sections.append({"id": sid, "title": title, "blocks": blocks})
    if not sections:
        return None
    return {"title": article["title"], "url": article["url"], "revised": article.get("revised", "")[:10], "sections": sections}


# ---------- seasons: weather and traveller interest by month ----------
def pleasant(hi, feels, rain):
    """A good day for sightseeing: dry, not cold, and not too hot (the feels-like limit allows humid coasts)."""
    return 18 <= feels <= 37 and hi <= 35 and rain < 5


def interest_for(dest):
    """Wikivoyage readers by calendar month, relative to that year's average (1.0 = an average month)."""
    path = RAW_INTEREST / f'{dest["id"]}.json'
    if not path.exists():
        return None
    items = json.loads(path.read_text(encoding="utf-8")).get("items", [])
    by_year = {}
    for it in items:
        by_year.setdefault(it["timestamp"][:4], []).append(it["views"])
    ratios = {m: [] for m in range(1, 13)}
    for it in items:
        views = by_year[it["timestamp"][:4]]
        mean = sum(views) / len(views)
        if len(views) == 12 and mean:  # complete years only
            ratios[int(it["timestamp"][4:6])].append(it["views"] / mean)
    if not all(ratios.values()):
        return None
    return [round(sum(v) / len(v), 2) for _, v in sorted(ratios.items())]


def seasons_for(dest):
    """Twelve months of averages from 10 years of daily weather, plus the share of pleasant days."""
    path = RAW_CLIMATE / f'{dest["id"]}.json'
    if not path.exists():
        return None
    daily = json.loads(path.read_text(encoding="utf-8"))["daily"]
    by_month, years = {m: [] for m in range(1, 13)}, set()
    for t, hi, lo, feels, rain in zip(daily["time"], daily["temperature_2m_max"], daily["temperature_2m_min"],
                                      daily["apparent_temperature_max"], daily["precipitation_sum"]):
        if hi is None or lo is None or feels is None:
            continue
        years.add(t[:4])
        by_month[int(t[5:7])].append((hi, lo, feels, rain or 0.0))
    if not all(by_month.values()):
        return None
    n_years = len(years)
    interest = interest_for(dest)
    months = []
    for m in range(1, 13):
        days = by_month[m]
        k = len(days)
        months.append({
            "m": m,
            "hi": round(sum(d[0] for d in days) / k, 1),
            "lo": round(sum(d[1] for d in days) / k, 1),
            "feels": round(sum(d[2] for d in days) / k, 1),
            "rain": round(sum(d[3] for d in days) / n_years),
            "wet": round(sum(1 for d in days if d[3] >= 2.5) / n_years, 1),
            "score": round(100 * sum(1 for d in days if pleasant(d[0], d[2], d[3])) / k),
            "interest": interest[m - 1] if interest else None,
        })
    return months


RAW_HISTORY = ROOT / "data" / "raw" / "history"


def history_for(dest, budget=650):
    """The opening of the destination's Wikipedia "History" section: a paragraph or two."""
    path = RAW_HISTORY / f'{dest["id"]}.json'
    if not path.exists():
        return None
    article = json.loads(path.read_text(encoding="utf-8"))
    full = article["text"]
    kind = "history"
    m = re.search(r"^== ?History ?==\s*\n(.*?)(?=^== [^=]|\Z)", full, re.M | re.S)
    if m:
        body = m.group(1)
    else:  # history under another heading ("Ancient to 14th century CE"), or else the article's introduction
        sub = re.search(r"^===? ?[^=\n]*(?:[Hh]istor|[Aa]ncient|[Cc]entur)[^=\n]* ?===?\s*\n(.*?)(?=^==)", full, re.M | re.S)
        body = sub.group(1) if sub else full.split("\n==")[0]
        kind = "history" if sub else "intro"
    body = re.sub(r"^=+.*?=+\s*$", "", body, flags=re.M)  # drop sub-headings
    text, used = [], 0
    for p in re.split(r"\n", body):
        p = re.sub(r"\s*\[[^\]]*\]", "", re.sub(r"\s+", " ", p))  # pronunciations like [hɐmpe]
        p = re.sub(r"\([^()]*\bIPA\b[^()]*\)", "", p)
        p = re.sub(r"\(\s*[;,:]?\s*\)", "", p).replace(" ,", ",").strip()
        if len(p) < 80 or used >= budget:
            continue
        piece = clip(p, budget - used)
        text.append(piece)
        used += len(piece)
        if len(text) == 2:
            break
    return {"text": "\n\n".join(text), "kind": kind, "title": article["title"], "url": article["url"]} if text else None


def fold(text):
    """Lower case, accents and punctuation removed, single spaces: for matching names in running text."""
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return " " + re.sub(r"[^a-z0-9]+", " ", text).strip() + " "


def wv_section(parts, name):
    """One top-level section of a Wikivoyage article ("See", "Eat"...), with its subsections."""
    out, inside, level = [], False, 0
    for lv, heading, body in parts:
        if inside and lv <= level:
            inside = False
        if heading.lower() == name and not inside:
            inside, level = True, lv
        if inside:
            out.append(heading + " " + body)
    return " ".join(out)


def guide_text(dest, section="see"):
    """The Wikivoyage article as folded text: one section (with subsections) and the whole article."""
    path = RAW_WV / f'{dest["id"]}.json'
    if not path.exists():
        return ("", "")
    parts = split_sections(json.loads(path.read_text(encoding="utf-8"))["text"])
    return (fold(wv_section(parts, section) + " " + (wv_section(parts, "drink") if section == "eat" else "")),
            fold(" ".join(h + " " + b for _, h, b in parts)))


# Words that do not tell two places apart ("Agra Fort" and "Agra Gate" are not the same place).
PLACE_WORDS = {"tomb", "fort", "temple", "mahal", "church", "museum", "garden", "gardens", "palace", "complex", "mandir", "masjid",
               "mosque", "ghat", "beach", "lake", "park", "hill", "cave", "caves", "the", "and", "shri", "sri", "national", "india"}
MINOR = re.compile(r"\b(statue|bust|plaque)\b", re.I)


def highlights_for(places, guide=("", ""), limit=8):
    """The most notable places to see, for the fly-over and a city's suggested route: named in the Wikivoyage guide
    (above all in its "See" section), linked from Wikipedia or Wikidata, UNESCO or ASI-protected, with opening hours
    or a fee. Not a generic name like "Shiva Temple", a one-word name without a link ("Lake", "Sunrise"), or the same
    place mapped twice."""
    see, whole = guide

    def generic(name):
        words = re.findall(r"[a-z]+", name.lower())
        return not words or all(w in GENERIC_WORDS for w in words)

    def guide_score(name):
        n = fold(name)
        if len(n) < 8 or (n.count(" ") < 3 and len(n) < 11):  # too short to find safely in running text
            return 0
        return 4 if n in see else 1.5 if n in whole else 0

    def tokens(name):
        return {w for w in fold(name).split() if len(w) >= 5 and w not in PLACE_WORDS}

    scored = []
    for p in places:
        name = p["name"].split(";")[0].strip()  # OSM sometimes joins two names with ";"
        if p["cat"] not in ("nature", "heritage", "sight") or generic(name):
            continue
        i = p["info"]
        linked = bool(i.get("wikipedia") or i.get("wikidata"))
        if " " not in name and not linked:
            continue
        score = (3 if linked else 0) + (3 if i.get("unesco") else 0) + (2 if i.get("asi") else 0) \
            + (1 if (i.get("hours") or i.get("fee")) else 0) + (0.5 if i.get("desc") else 0) + (0.5 if p["cat"] == "heritage" else 0) \
            + guide_score(name) - (2 if MINOR.search(name) else 0)
        scored.append((score, -p["km"], name, p))
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    out, seen = [], set()
    for _, _, name, p in scored:
        if norm(name) in seen:
            continue
        # The same monument mapped twice under two spellings: close together and sharing a telling word.
        if any(km_between(p["lat"], p["lon"], o["lat"], o["lon"]) < 0.25 and tokens(name) & tokens(o["name"]) for o in out):
            continue
        seen.add(norm(name))
        out.append({**{k: p[k] for k in ("id", "cat", "sub", "lat", "lon")}, "name": name})
        if len(out) == limit:
            break
    return out


def route_for(dest, highlights, max_km=25, stops=6):
    """A sensible order to see the famous places: start at the one nearest the centre, then keep going to the
    nearest one not yet seen (greedy nearest neighbour). Straight lines, so a guide to the order, not the roads."""
    near = [h for h in highlights if km_between(h["lat"], h["lon"], dest["lat"], dest["lon"]) <= max_km][:stops]
    if len(near) < 2:
        return None
    left = near[:]
    cur = min(left, key=lambda h: km_between(h["lat"], h["lon"], dest["lat"], dest["lon"]))
    order, total = [cur], 0.0
    left.remove(cur)
    while left:
        nxt = min(left, key=lambda h: km_between(h["lat"], h["lon"], cur["lat"], cur["lon"]))
        total += km_between(cur["lat"], cur["lon"], nxt["lat"], nxt["lon"])
        order.append(nxt)
        left.remove(nxt)
        cur = nxt
    return {"ids": [h["id"] for h in order], "km": round(total, 1)}


FOOD_CONFIG = ROOT / "pipeline" / "food.json"
RAW_FOOD = ROOT / "data" / "raw" / "food"
CHAINS = re.compile(r"\b(mcdonald|domino|kfc|pizza hut|subway|starbucks|burger king|haldiram|cafe coffee day|ccd|baskin|wow! momo|barista|"
                    r"costa coffee|chaayos|dunkin|taco bell|bikanervala|amul|laduree|ladur.e|chicking|burger singh|theobroma|mad over donuts|krispy kreme|nando|tim hortons|third wave|blue tokai|la pino|faasos|behrouz)\b", re.I)
MORNING = re.compile(r"breakfast|coffee|tea|chai|dosa|idli|south indian|paratha|sweets|bakery|kachori|puri|irani", re.I)
GENERIC_FOOD = {"sweet", "sweets", "shop", "food", "foods", "court", "restaurant", "cafe", "dhaba", "hotel", "sea", "fast", "bakery", "tea", "stall",
                "canteen", "juice", "corner", "point", "centre", "center", "house", "the", "and", "veg", "pure", "family", "fish", "snacks", "bar"}
STREETY = re.compile(r"chaat|street|snack|lassi|juice|ice cream|sweets|momo|pav|vada|kachori|samosa|faluda|kulfi", re.I)


def food_slots(p):
    """When in the day a place suits: breakfast, lunch, snack, dinner."""
    sub, cuisine, name = p["sub"].split(" · ")[0], p["info"].get("cuisine", ""), p["name"]
    text = cuisine + " " + name
    slots = set()
    if sub in ("Café", "Bakery", "Sweet shop", "Dairy") or MORNING.search(text):
        slots.add("breakfast")
    if sub in ("Street food", "Food court", "Ice cream", "Sweet shop", "Dairy") or STREETY.search(text):
        slots.add("snack")
    if sub == "Restaurant":
        slots.update(("lunch", "dinner"))
    return slots


def food_score(p, guide):
    eat, whole = guide
    n = fold(p["name"])
    long_enough = len(n) >= 8 and not (n.count(" ") < 3 and len(n) < 10)
    i = p["info"]
    score = (4 if long_enough and n in eat else 1.5 if long_enough and n in whole else 0) + (3 if i.get("wikipedia") or i.get("wikidata") else 0) \
        + (1 if i.get("hours") else 0) + (0.5 if i.get("cuisine") else 0) + (0.5 if i.get("veg") else 0) + (0.3 if p.get("local") else 0)
    return score - 0.08 * p["km"]


def food_ok(p):
    """Not a chain, and a real name (not "Sweet Shop" or "Food Court")."""
    words = re.findall(r"[a-z]+", fold(p["name"]))
    return not (p["info"].get("chain") or CHAINS.search(p["name"])) and bool(words) and not all(w in GENERIC_FOOD for w in words)


def food_places(dest, places):
    """The best places to eat near the centre, and a day of food: breakfast, lunch, a snack and dinner, each near the one before."""
    guide = guide_text(dest, "eat")
    eats = [p for p in places if p["cat"] == "eat" and p["km"] <= max(6, dest["radius_km"] / 3) and food_ok(p)]
    scored = sorted(((food_score(p, guide), p) for p in eats), key=lambda x: -x[0])
    best, names = [], set()
    for sc, p in scored:
        if sc < 0.5 or norm(p["name"]) in names:
            continue
        names.add(norm(p["name"]))
        best.append(p["id"])
        if len(best) == 12:
            break
    score_of = {p["id"]: sc for sc, p in scored}
    eat_text = guide[0]
    recommended = [i for i in best if (lambda n: len(n) >= 8 and n in eat_text)(fold(next(p for p in eats if p["id"] == i)["name"]))]
    day, used, used_names, at, total = [], set(), set(), (dest["lat"], dest["lon"]), 0.0
    for slot in ("breakfast", "lunch", "snack", "dinner"):
        pick = None
        for reach in (2.5, 5.0):
            options = [(score_of[p["id"]] - 0.7 * km_between(at[0], at[1], p["lat"], p["lon"]), p) for p in eats
                       if p["id"] not in used and norm(p["name"]) not in used_names
                       and slot in food_slots(p) and score_of[p["id"]] >= 0.5 and km_between(at[0], at[1], p["lat"], p["lon"]) <= reach]
            if options:
                pick = max(options, key=lambda x: x[0])[1]
                break
        if not pick:
            continue
        total += km_between(at[0], at[1], pick["lat"], pick["lon"]) if day else 0
        day.append({"id": pick["id"], "slot": slot})
        used.add(pick["id"])
        used_names.add(norm(pick["name"]))
        at = (pick["lat"], pick["lon"])
    return {"best": best, "wv": recommended, "day": {"stops": day, "km": round(total, 1)} if len(day) >= 2 else None}


def food_story(dest_id, food_config):
    """Food history and what to eat when, from pipeline/food.json and the Wikipedia summaries fetch_food.py saved."""
    conf = food_config.get(dest_id)
    if not conf:
        return None

    def article(titles):
        for t in titles:
            path = RAW_FOOD / f'{re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")}.json'
            if path.exists():
                return json.loads(path.read_text(encoding="utf-8"))
        return None

    cuisine = article(conf["cuisine"])
    dishes = []
    for d in conf["dishes"]:
        a = article(d.get("wiki", []))
        if not a and not d.get("text"):
            continue
        item = {"name": d["name"], "meal": d["meal"], "text": d.get("text") or a["extract"], "_plain": not d.get("text")}
        if a:
            item.update(title=a["title"], url=a["url"], photo=a.get("photo"))
        if d.get("wv"):
            item["wv"] = True
        if d.get("months"):
            item["months"] = d["months"]
            if d.get("festival"):
                item["festival"] = d["festival"]
            if a and a.get("season"):
                item["season"] = a["season"]
        dishes.append({k: v for k, v in item.items() if v})
    return {"cuisine": {"title": cuisine["title"], "text": cuisine["extract"], "url": cuisine["url"], "photo": cuisine.get("photo"), "_plain": True}
            if cuisine else None, "dishes": dishes}


def share_food(dests):
    """A state's dishes and cuisine repeat in each of its cities, so each Wikipedia article's text, link and photo is kept
    once, in "foods", and the cities refer to it by title ("ref"). The app puts them back together when it starts
    (expandFood in src/data/catalog.ts). A dish described in the city's own words stays in full."""
    foods = {}

    def ref(item):
        if not item:
            return item
        plain = item.pop("_plain", False)
        if not plain or not item.get("title"):
            return item
        body = {k: item[k] for k in ("title", "text", "url", "photo") if k in item}
        if foods.setdefault(item["title"], body) != body:
            return item
        return {**{k: v for k, v in item.items() if k not in body}, "ref": item["title"]}

    for d in dests:
        f = d.get("food")
        if f:
            f["cuisine"] = ref(f["cuisine"])
            f["dishes"] = [ref(x) for x in f["dishes"]]
    return foods


RAW_PHOTOS = ROOT / "data" / "raw" / "photos"


def photo_for(dest):
    meta = RAW_PHOTOS / f'{dest["id"]}.json'
    if not meta.exists() or not (OUT.parent / "photos" / f'{dest["id"]}.jpg').exists():
        return None
    m = json.loads(meta.read_text(encoding="utf-8"))
    return {"src": f'photos/{dest["id"]}.jpg', "author": m["author"], "license": m["license"], "licenseUrl": m.get("licenseUrl", ""), "page": m["page"]}


MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def best_months_text(months):
    best = [m["m"] for m in months if m["score"] >= 75]
    return ", ".join(MONTH_ABBR[m - 1] for m in best) or "-"


# ---------- main ----------
def load_elements(dest):
    els = []
    for name in (f'{dest["id"]}.json', f'{dest["id"]}.food.json', f'{dest["id"]}.street.json', f'{dest["id"]}.services.json'):
        path = RAW_OSM / name
        if path.exists():
            els.extend(json.loads(path.read_text(encoding="utf-8"))["elements"])
        else:
            print(f"  warning: {name} missing; run pipeline/fetch_osm.py")
    return els


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    dests = config["destinations"]
    seen, rows, rejected = set(), [], []

    for dest in dests:
        for el in load_elements(dest):
            oid = el["type"][0] + str(el["id"])
            if oid in seen:  # the same element can fall inside two destinations' circles
                continue
            seen.add(oid)
            tags = el.get("tags", {})
            lat = el.get("lat", el.get("center", {}).get("lat"))
            lon = el.get("lon", el.get("center", {}).get("lon"))
            if lat is None or lon is None:
                rejected.append({"id": oid, "name": tags.get("name", ""), "dest": dest["id"], "reason": "no coordinates"})
                continue
            home = min(dests, key=lambda d: km_between(lat, lon, d["lat"], d["lon"]))
            name, local = display_names(tags, home.get("lang", ""))
            row = {"id": oid, "name": name or tags.get("name", ""), "dest": home["id"], "lat": round(lat, 6), "lon": round(lon, 6),
                   "km": round(km_between(lat, lon, home["lat"], home["lon"]), 1)}
            cat, sub = classify(tags)
            if cat is None:
                rejected.append({**row, "reason": sub})
                continue
            if cat == "help":
                label = {"hospital": "Hospital", "clinic": "Clinic", "police": "Police station"}[sub]
                if sub == "hospital" and re.search(r"primary health|community health|\bphc\b|\bchc\b", name, re.I):
                    label = "Health centre"
                info = {"phone": info_for(tags, cat, name).get("phone", ""), "emergency": "yes" if tags.get("emergency") == "yes" else "",
                        "operator": tags.get("operator:type") or tags.get("operator", "")}
                rows.append({**row, "cat": "help", "kind": "police" if sub == "police" else "medical", "sub": label, "name": name or label,
                             "info": {k: v for k, v in info.items() if v}})
                continue
            if cat == "service":
                if not name and sub in ("travel_agent", "guide", "car_rental"):
                    rejected.append({**row, "reason": "no name"})
                    continue
                info = info_for(tags, cat, name)
                rows.append({**row, "cat": "service", "kind": sub, "sub": SERVICE_LABELS[sub], "name": name or SERVICE_LABELS[sub],
                             "info": {k: info[k] for k in ("phone", "web", "hours") if k in info}, "_tags": len(tags)})
                continue
            if not name or not (LATIN.search(name) or INDIC.search(name)):
                rejected.append({**row, "reason": "no name"})
                continue
            if tags.get("tourism") == "hostel" and (STUDENT_HOSTEL.search(name) or name.lower() == "hostel"):
                rejected.append({**row, "reason": "student or community hostel"})
                continue
            if cat == "nature" and FOREST_RESERVE.search(name):
                rejected.append({**row, "reason": "forest reserve, not a visitor place"})
                continue
            cat, sub = refine_by_name(cat, sub, name)
            info = info_for(tags, cat, name)
            if cat == "eat" and info.get("cuisine"):
                sub = sub + " · " + info["cuisine"]
            rows.append({**row, "cat": cat, "sub": sub, "name": name, "local": local, "info": info, "_tags": len(tags)})

    # Drop duplicates: the same name and category mapped twice close together (keep the richer one).
    rows.sort(key=lambda r: -r.get("_tags", 0))
    kept, by_key = [], {}
    for r in rows:
        key = (r["cat"], norm(r["name"]))
        dup = None
        if r["cat"] != "help":
            dup = next((k for k in by_key.get(key, []) if km_between(k["lat"], k["lon"], r["lat"], r["lon"]) < duplicate_radius_km(r)), None)
        if dup:
            rejected.append({k: r[k] for k in ("id", "name", "dest", "lat", "lon", "km")} | {"reason": "duplicate of " + dup["id"]})
            continue
        by_key.setdefault(key, []).append(r)
        kept.append(r)
    for r in kept:
        r.pop("_tags", None)
        if not r.get("local"):
            r.pop("local", None)
    kept.sort(key=lambda r: (r["dest"], r["km"]))
    places = [r for r in kept if r["cat"] not in ("help", "service")]
    help_rows = [r for r in kept if r["cat"] == "help"]
    service_rows = [r for r in kept if r["cat"] == "service"]
    for r in help_rows + service_rows:
        r.pop("cat")

    generated = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("dest-*.js"):
        f.unlink()
    header = ("// Generated by pipeline/build_app_data.py on " + generated + ". Do not edit by hand.\n"
              "// Places (c) OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright\n")
    index_dests, summary, season_rows = [], [], []
    food_config = json.loads(FOOD_CONFIG.read_text(encoding="utf-8"))["destinations"] if FOOD_CONFIG.exists() else {}
    for d in dests:
        mine = [p for p in places if p["dest"] == d["id"]]
        helps = [h for h in help_rows if h["dest"] == d["id"]]
        services = [s for s in service_rows if s["dest"] == d["id"]]
        tips = tips_for(d)
        months = seasons_for(d) or []
        season_rows += [{"dest": d["id"], **m} for m in months]
        counts = {c: sum(1 for p in mine if p["cat"] == c) for c in CATS}
        helpc = {k: sum(1 for h in helps if h["kind"] == k) for k in ("medical", "police")}
        payload = {"places": mine, "help": helps, "services": services, "tips": tips, "food": food_places(d, mine)}
        target = OUT / f'dest-{d["id"]}.js'
        target.write_text(
            header + ("// Tips: Wikivoyage contributors, CC BY-SA 4.0: " + tips["url"] + "\n" if tips else "") +
            "(window.GHUMO_DEST = window.GHUMO_DEST || {})[" + json.dumps(d["id"]) + "] = " +
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
        keep = ("id", "name", "local", "lang", "aka", "state", "region", "hub", "lat", "lon", "radius_km", "blurb")
        index_dests.append({**{k: d[k] for k in keep if k in d}, "counts": counts, "help": helpc, "services": len(services),
                            "hasTips": bool(tips), "months": months, "history": history_for(d)})
        index_dests[-1]["highlights"] = highlights_for(mine, guide_text(d))
        index_dests[-1]["walk"] = route_for(d, index_dests[-1]["highlights"])
        index_dests[-1]["photo"] = photo_for(d)
        index_dests[-1]["food"] = food_story(d["id"], food_config)
        summary.append((d["id"], counts, helpc, len(services), bool(tips), best_months_text(months), target.stat().st_size))
    foods = share_food(index_dests)
    (OUT / "index.js").write_text(
        header + "// Weather by Open-Meteo.com (CC BY 4.0); traveller interest from Wikimedia page views.\n" +
        "// History: Wikipedia contributors, CC BY-SA 4.0, shortened.\n" +
        "window.GHUMO_INDEX = " + json.dumps({"generated": generated, "regions": config["regions"], "foods": foods, "destinations": index_dests},
                                                       ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")

    PROCESSED.mkdir(parents=True, exist_ok=True)
    info_keys = sorted({k for r in places for k in r["info"]})
    with open(PROCESSED / "places.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "dest", "cat", "sub", "name", "name_local", "lat", "lon", "km_from_hub", *info_keys])
        for r in places:
            w.writerow([r["id"], r["dest"], r["cat"], r["sub"], r["name"], r.get("local", ""), r["lat"], r["lon"], r["km"],
                        *[r["info"].get(k, "") for k in info_keys]])
    with open(PROCESSED / "help.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "dest", "kind", "sub", "name", "lat", "lon", "km_from_hub", "phone", "emergency", "operator"])
        for r in help_rows:
            w.writerow([r["id"], r["dest"], r["kind"], r["sub"], r["name"], r["lat"], r["lon"], r["km"],
                        r["info"].get("phone", ""), r["info"].get("emergency", ""), r["info"].get("operator", "")])
    with open(PROCESSED / "services.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "dest", "kind", "sub", "name", "lat", "lon", "km_from_hub", "phone", "web"])
        for r in service_rows:
            w.writerow([r["id"], r["dest"], r["kind"], r["sub"], r["name"], r["lat"], r["lon"], r["km"], r["info"].get("phone", ""), r["info"].get("web", "")])
    with open(PROCESSED / "seasons.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["dest", "m", "hi", "lo", "feels", "rain", "wet", "score", "interest"])
        w.writeheader()
        w.writerows(season_rows)
    with open(PROCESSED / "rejected.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["id", "dest", "name", "lat", "lon", "km", "reason"], extrasaction="ignore")
        w.writeheader()
        w.writerows(sorted(rejected, key=lambda r: (r.get("reason", ""), r.get("dest", ""))))

    print(f"{'destination':<12} {'nature':>6} {'herit.':>6} {'sights':>6} {'eat':>6} {'stays':>6} {'medical':>7} {'police':>6} {'serv.':>5} "
          f"{'tips':>4} {'file':>7}  best months")
    for did, c, h, sv, t, best, size in summary:
        print(f"{did:<12} {c['nature']:>6} {c['heritage']:>6} {c['sight']:>6} {c['eat']:>6} {c['stay']:>6} {h['medical']:>7} {h['police']:>6} "
              f"{sv:>5} {'yes' if t else 'no':>4} {size // 1024:>5} KB  {best}")
    reasons = {}
    for r in rejected:
        key = "duplicate" if r["reason"].startswith("duplicate") else r["reason"]
        reasons[key] = reasons.get(key, 0) + 1
    print(f"kept {len(places)} places and {len(help_rows)} help points; dropped " +
          ", ".join(f"{k} {v}" for k, v in sorted(reasons.items(), key=lambda kv: -kv[1])))


if __name__ == "__main__":
    main()
