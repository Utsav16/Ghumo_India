"""Download what decides the best time to visit each destination.

    data/raw/climate/<id>.json    10 years of daily weather (Open-Meteo historical archive, ERA5)
    data/raw/interest/<id>.json   10 years of monthly Wikivoyage page views: when travellers read about it

Files that already exist are kept unless --refresh is given.

Open-Meteo's free plan allows 10,000 calls a day and 5,000 an hour, and counts every 2 weeks of data at one place
as a call: 10 years of one city is about 261 calls. So weather is fetched at about 17 cities an hour and up to 36 a
day (the count is kept in data/raw/climate/_usage.json); run the script again the next day for the rest.

    python -I pipeline/fetch_seasons.py [--refresh] [destination ids...]

Weather data by Open-Meteo.com (CC BY 4.0), free for non-commercial use. Page views: Wikimedia REST API.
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
RAW_CLIMATE = ROOT / "data" / "raw" / "climate"
RAW_INTEREST = ROOT / "data" / "raw" / "interest"
USER_AGENT = "ghumo-data-pipeline/0.3 (personal travel prototype)"
YEARS = (2015, 2024)  # complete years of weather
VIEW_MONTHS = ("2016010100", "2025123100")  # complete years of page views


class DailyLimit(Exception):
    """Open-Meteo says the free daily limit is used up."""


HOURLY, DAILY = 4500, 9400  # weighted calls, below Open-Meteo's free 5,000 an hour and 10,000 a day
USAGE = RAW_CLIMATE / "_usage.json"


def calls_per_city():
    days = (YEARS[1] - YEARS[0] + 1) * 365.25
    return int(-(-days // 14))  # every 2 weeks at one place counts as a call


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                return json.loads(resp.read())
        except urllib.error.HTTPError as e:
            if e.code == 429:
                raise DailyLimit(e.read()[:200].decode("utf-8", "replace"))
            last = e
            time.sleep(5 * 2**attempt)
        except (OSError, urllib.error.URLError, ValueError) as e:
            last = e
            time.sleep(5 * 2**attempt)
    raise RuntimeError(f"{url[:90]}...: {last}")


def climate(dest):
    q = urllib.parse.urlencode({
        "latitude": dest["lat"], "longitude": dest["lon"],
        "start_date": f"{YEARS[0]}-01-01", "end_date": f"{YEARS[1]}-12-31",
        "daily": "temperature_2m_max,temperature_2m_min,apparent_temperature_max,precipitation_sum",
        "timezone": "Asia/Kolkata",
    })
    data = get("https://archive-api.open-meteo.com/v1/archive?" + q)
    if "daily" not in data:
        raise RuntimeError("no daily data: " + str(data)[:200])
    return data


def interest(dest):
    title = urllib.parse.quote(dest["wikivoyage"].replace(" ", "_"), safe="")
    url = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikivoyage/all-access/user/"
           f"{title}/monthly/{VIEW_MONTHS[0]}/{VIEW_MONTHS[1]}")
    return get(url)


def main(argv):
    refresh = "--refresh" in argv
    only = [a for a in argv if not a.startswith("--")]
    RAW_CLIMATE.mkdir(parents=True, exist_ok=True)
    RAW_INTEREST.mkdir(parents=True, exist_ok=True)
    failed, weather_stopped = [], ""
    today = time.strftime("%Y-%m-%d")
    usage = json.loads(USAGE.read_text()) if USAGE.exists() else {}
    used = usage.get(today, 0)
    cost = calls_per_city()
    for dest in json.loads(CONFIG.read_text(encoding="utf-8"))["destinations"]:
        if only and dest["id"] not in only:
            continue
        for folder, fn, what in ((RAW_CLIMATE, climate, "weather"), (RAW_INTEREST, interest, "page views")):
            out = folder / f'{dest["id"]}.json'
            if out.exists() and not refresh:
                print(f'{dest["id"]} {what}: kept existing', flush=True)
                continue
            if fn is interest and not dest.get("wikivoyage"):
                continue
            if fn is climate:
                if weather_stopped:
                    continue
                if used + cost > DAILY:
                    weather_stopped = f"today's free Open-Meteo allowance is used ({used} of {DAILY} calls)"
                    continue
            try:
                data = fn(dest)
            except DailyLimit as e:
                weather_stopped = "Open-Meteo's free daily limit is reached (" + str(e)[:80] + ")"
                continue
            except RuntimeError as e:
                print(f'{dest["id"]} {what}: FAILED ({e})', flush=True)
                failed.append(f'{dest["id"]} {what}')
                continue
            out.write_text(json.dumps(data), encoding="utf-8")
            n = len(data["daily"]["time"]) if fn is climate else len(data.get("items", []))
            print(f'{dest["id"]} {what}: {n} {"days" if fn is climate else "months"}', flush=True)
            if fn is climate:
                used += cost
                USAGE.write_text(json.dumps({today: used}))
                time.sleep(3600 * cost / HOURLY)  # stay under the hourly limit
            else:
                time.sleep(1)
    if weather_stopped:
        left = sum(1 for d in json.loads(CONFIG.read_text(encoding="utf-8"))["destinations"] if not (RAW_CLIMATE / f'{d["id"]}.json').exists())
        print(f"Weather paused: {weather_stopped}. {left} destinations still need it: run this again tomorrow.", flush=True)
    if failed:
        sys.exit("Not downloaded: " + ", ".join(failed))


if __name__ == "__main__":
    main(sys.argv[1:])
