# Ghumo India

One app for a foreign traveller's whole trip to India:
- **a step-by-step path** in the order things have to happen: check you can go, choose, plan, book, get ready, meet people, arrive, travel safely
- **a fix for each common problem:** what touts say and what to do, arriving at night, closed days, festivals, trip pace, safer journeys, rules on site
- what to see, where to eat and stay, and **the famous places of each city in a suggested order**
- the best time to go
- your route, city by city, and **a booking checklist made from it**, with due dates and links
- **travel companions on the same dates**, with chat and meetups
- guides and cars
- help nearby when something goes wrong

The full plan is in [docs/product-plan.md](docs/product-plan.md), and the competitor research behind it is in [docs/research/travel-apps.md](docs/research/travel-apps.md).

**Status:** phase 1. The React + TypeScript app covers 15 destinations with real data. Companion matching and chat work in **demo mode**, with made-up travellers, until Ghumo India has a server.

| Home | Start here | Get ready | Book | A city's famous places |
|---|---|---|---|---|
| ![Home](docs/screenshots/phone-home.png) | ![Start here](docs/screenshots/phone-start.png) | ![Get ready](docs/screenshots/phone-ready.png) | ![Book](docs/screenshots/phone-book.png) | ![Route through Jaipur's famous places](docs/screenshots/phone-map.png) |

| Arrive | Destination | Travel together | Chat | Trip |
|---|---|---|---|---|
| ![Arrive](docs/screenshots/phone-arrive.png) | ![Destination](docs/screenshots/phone-dest.png) | ![People](docs/screenshots/phone-people.png) | ![Chat](docs/screenshots/phone-chat.png) | ![Trip](docs/screenshots/phone-trip.png) |

![The home page on a wide screen](docs/screenshots/desktop-home.png)

## The design

- **Look:** a premium, photo-led look with India's colours: ivory and ink, peacock teal, saffron, marigold gold and royal indigo. Headings use DM Serif Display, which is embedded so it also works when the app is opened from disk.
- **Navigation:** on wide screens the main sections (Explore, India, Food, Tours, Plan, People, Chats, Safety) run across the top, with Start here, My trip and an **SOS** button on the right. On phones they sit in a floating glass dock at the bottom.
- **A moving Indian landscape behind every page,** drawn in code (`src/components/Scene.tsx`):
  - the Himalaya far away
  - a skyline of the Taj Mahal, Qutub Minar, Hawa Mahal, a Rajasthani fort, India Gate, a South Indian temple tower and chhatris
  - in front, palms, Varanasi's ghats, a Kochi fishing net and a houseboat on the backwaters

  Each layer drifts at its own speed. Clouds, birds, kites and a train pass by, and the colours follow India's season.
- **Photo heroes:**
  - **Home:** a full-screen slideshow of seven landscapes (the Taj, Udaipur, Varanasi, Alleppey, Goa, Coorg, Mehrangarh), slowly zooming and crossfading, with a "Where in India?" search.
  - **Other pages and destinations:** each opens on a photo banner. Every photo is credited to its author, with its licence.
- **Motion:** everything stays still for people who ask their system for less motion, and with `?still` in the address.

## What it does

**Plan step by step**
- **Home page:** an opening animation (a plane flies a classic route over India and draws it as it goes), the six steps of a trip, the best places for any month with photos, ready-made routes, and every destination.
- **Start here** (`#/start`): eight steps, in the order they have to happen. Each shows its status for your trip (done, started, next) and, once the trip has a start date, when to do it (for example "e-Visa between 12 Nov 2026 and 8 Mar 2027").
  1. Check you can go
  2. Choose where and when
  3. Build your route
  4. Book in the right order
  5. Get ready
  6. Find travel companions (optional)
  7. Arrive safely
  8. Travel safely
- **Get ready** (`#/ready`), 12 topics in order:
  - An **entry check by passport**: e-Visa, visa on arrival (Japan, South Korea, some UAE citizens), no visa (Nepal, Bhutan), or a regular visa (Pakistani origin).
  - The e-Visa (book flights first; apply 4 to 120 days ahead), the two forms for the last 3 days (e-Arrival card, Air Suvidha health declaration), and **trains as a foreign visitor** (Foreign Tourist quota; Tatkal needs Aadhaar; tourist bureaus).
  - Money, phone, health, laws, customs, getting around, women and LGBTQ+ travellers, and everyday things.

  Every fact names its source and when it was checked.
- **Arrive safely** (`#/arrive`): the e-Arrival card (72 h before) and the health declaration (24 h before), with your dates. Then from the plane to the hotel: what to have ready, customs, money and SIM, getting to the hotel safely, landing late at night, and what touts say at airports.
- **Book your trip** (`#/book`): a checklist made from your route, in the order to do it:
  - before you fly: passport, e-Visa, flights in and out, insurance, health, arrival card
  - a stay for every city, with a Booking.com search for your exact dates
  - every ride between cities, with flights, trains (IRCTC), a car with driver or buses depending on the distance
  - plans for each city, emergency numbers, and sharing your plan
  - each item has a due date ("By Mon 8 Mar", "Due in 3 days", "Overdue", "Opens Fri 12 Nov") and is ticked off and remembered. Ghumo India links out and is paid by none of these services.
- **Motion:** sections rise in as you scroll, numbers count up, route lines flow. Everything stays still for readers who ask their system for less motion, and with `?still` in the address.

**Solutions to common problems** (every one is listed in [docs/research/problems-and-solutions.md](docs/research/problems-and-solutions.md))
- **Know before you go**, on each city page:
  - notices in force, and this month's season notes
  - the scams to watch for there, as "they say / you do" cards
  - arriving, getting around, local rules, women travellers, swimming, animals and shopping
- **Place details:**
  - opening hours, closed days and tickets for foreign and Indian visitors (from official sites)
  - Delhi's India Biennale Pass on the 11 monuments it covers, shown only until 21 Mar 2027
  - visiting rules for places of worship
  - a **"Show the driver"** card with the name in the local script
- **Trip:**
  - a **pace check**: nights per city, one-night stops, time in transit, rest days
  - warnings on each stop: closed days (the Taj Mahal on Fridays), notices, festivals and holidays on your dates, season notes
  - safety and timing notes on each journey: daylight for long drives, overnight trains, fog in the north in Dec–Jan, Goa's two airports, when train bookings open
- **Book:**
  - a **Do next** list
  - the checklist in the order it has to happen, with train booking-opening dates, the Air Suvidha form and an airport-to-hotel plan
- **Safety:**
  - **Get home safely**: call 112, share where you are, and keep a ride log (number plate and driver), kept on your phone only
  - what to do if you are scammed or robbed, bitten by an animal, have an upset stomach, lose your passport, or face hospital bills
  - overnight journeys, roads, swimming, women and LGBTQ+ travellers
  - all 13 scam cards, and the 139 railway helpline

**Food** (`#/food/<city>`)
- **A day of food:**
  - breakfast, lunch, an afternoon snack and dinner, each near the one before
  - on a small map with numbered pins and flowing arrows
  - each stop says what to try there
- **What to eat, and when:** each city's dishes with photos, meal times, and videos and Wikipedia links. Seasons and festivals are shown only where the source says so, for example malaiyo in winter, ghevar for Teej and modak for Ganesh Chaturthi.
- **Best places to eat:**
  - ranked from OpenStreetMap, with Wikivoyage's picks first and chains left out
  - **where the food comes from** (Wikipedia)

**Complete India tours** (`#/tours`)
- **Four tours:**
  - all 15 destinations (38 nights)
  - Classic India in 3 weeks
  - North and South India in 2 weeks each
- **Each tour has:**
  - a route map with arrows
  - the best months, from 10 years of weather
  - a day-by-day plan (famous places in order, a day of food, a dish each evening, the journeys)
  - one button to make it your trip

**Discover**
- **15 destinations:**
  - North: Delhi, Agra, Jaipur, Udaipur, Jodhpur, Varanasi, Rishikesh
  - West: Mumbai, Goa
  - South: Kochi, Alleppey, Hampi, Coorg, Chikmagalur, Gokarna
- **The look follows India's season**: winter, summer, monsoon, or after the monsoon.
- **"When are you going?"** Pick a month, and the home page ranks the best destinations and popular routes for it.
- **Destination pages:**
  - **Famous places, in order:** a suggested order for the city's best-known sights, nearest next, as a numbered list and on the map, where the line has arrows and flowing dashes in the direction to go. The map opens on this route; "All places" shows everything.
  - places to see, eat and stay, as a list or a map
  - **When to go:** a 12-month chart of pleasant days, with highs, lows, rain and traveller interest for every month
  - traveller tips from Wikivoyage: getting around, tickets, scams, customs
  - **Guides and cars:** nearby travel agents, guides, car rentals, taxi stands and tourist offices, plus trusted booking sites. Self-drive comes with a warning, because most firms need an Indian licence.
- **Place details:** directions, hours and fees, restaurants nearby with veg labels, stays nearby, and travel videos on YouTube.

**India at a glance**
- **Fly over India:**
  - a satellite view of the country; the camera glides from destination to destination, north to south, like a drone
  - at each stop the camera frames its famous places, numbered and joined in order with arrows, with a short history from Wikipedia, its best months, and buttons to explore it or add it to your trip
  - pause, step back and forth, tap any destination, or switch between satellite and street map
- **Highlights per destination:** the most notable places, ranked by whether the Wikivoyage guide names them (above all in its "See" section), Wikipedia or Wikidata links, UNESCO and ASI status, and opening hours or fees. The same monument mapped twice is counted once. For example: India Gate, Red Fort and Humayun's Tomb for Delhi; Hawa Mahal, City Palace and Amber Fort for Jaipur.
- **India in numbers:** destinations, places to see, places to eat, stays, and hospitals and police stations.
- **"When is India at its best?":** a heatmap of pleasant days for all 15 destinations × 12 months, with a table view.

![India at a glance](docs/screenshots/desktop-india.png)

**My trip**
- **Dates:** cities, nights and a start date give every stop its dates.
- **Season check:** each stop says whether its dates are a good time to be there, and names the best months if not.
- **Getting between cities:** each leg shows distance, rough travel time, and links for trains, flights, buses and the road route.
- **Route map** with numbered stops and arrows between them, and a **Book everything** button that opens the checklist.
- **Popular routes** as a starting point, ranked for your month, plus a route map, saved places under each stop, and Undo.

**Travel together** (demo mode)
- **Profile:** first name, country, languages, age range, travel style. Optional: gender, which enables the women-only setting.
- **Matches:** travellers in the same city on overlapping dates, with a flexibility of ±0, 1, 3 or 7 days.
  - Ranked by days together, shared interests, budget, pace, language and trust (verification and reviews).
  - Each match says why it was suggested, e.g. "In Jaipur with you Fri 12 Mar – Mon 15 Mar (4 days)".
- **Filters:** women only, ID-verified only, speaks my language, one destination.
- **Chat by consent:** a first message is a request that the other person accepts or declines. Women can accept requests from women only.
- **In a chat:**
  - share your route, and the other traveller sees which days you overlap and can add your stops to their trip
  - **propose a meetup** by picking a day, time and a public place from the map data; others answer Going, Maybe or Can't
- **Group chats** for each destination and month on your route. Unread badges show on the Chats tab.
- **Safety:** report and block in every chat, a reminder to meet in public, and privacy by design. Others see only your cities and dates, never where you stay, and there is no "people near me" map.

**Safety**
- Call 112, plus national helplines: ambulance, police, fire, women (181 and 1091), tourists (1363) and cyber fraud (1930).
- The nearest hospitals and police stations around a destination or your own location.

## Run it

```
npm install
npm run build          # type-check, then build into dist/
```

Open `dist/index.html` straight from disk in any browser, or host the `dist/` folder anywhere. `npm run dev` starts Vite's local dev server, if you want live reload while editing.

### Rebuild the data

Python 3.10 or newer, standard library only:

```
python -I pipeline/fetch_osm.py           # OpenStreetMap: places, stays, food, services, hospitals (keeps files already downloaded)
python -I pipeline/fetch_wikivoyage.py    # Wikivoyage travel guides
python -I pipeline/fetch_seasons.py       # 10 years of daily weather (Open-Meteo) and monthly Wikivoyage readers
python -I pipeline/fetch_history.py       # Wikipedia articles, for each destination's short history
python -I pipeline/build_app_data.py      # clean everything, write public/data/ and data/processed/*.csv
npm run build
```

Destinations are listed in `pipeline/destinations.json`.

### Tests

```
npm run check          # TypeScript
npm test               # 89 unit tests: food seasons, tour day plans, trip dates and legs, checklist order and due dates, pace, closed days, notices, festivals, entry rules, seasons, matching, filters, links
npm run e2e            # 56 browser checks (layout, navigation, the moving scene) in headless Edge or Chrome on the built app, with its security policy on
npm run e2e:firefox    # ...and screenshots of the main screens in Firefox
npm run docs:screens   # ...and refresh the screenshots in this README
```

The browser is driven over a pipe, so no network port is opened. Screenshots go to `tests/e2e/out/`. The checks run with motion on (and also once in still mode); Firefox screenshots use `?still`, because Firefox takes them the moment the page has loaded.

## The data

| Source | What | Kept |
|---|---|---|
| OpenStreetMap | places to see, food (restaurants, cafés, street food, sweet shops, bakeries), stays, guides and cars, hospitals and police | 19,065 places, 5,488 help points |
| Wikivoyage | traveller tips for every destination | 15 guides, shortened |
| Open-Meteo (ERA5) | daily weather 2015–2024 | 12 months × 15 destinations |
| Wikimedia page views | Wikivoyage readers by month, 2016–2025 | traveller-interest index |
| Wikipedia | each destination's history | 15 short histories |
| Wikimedia Commons | a photo of each destination, and of its dishes | 15 + 54 photos, each credited to its author with its licence |
| Wikipedia (food) | each city's cuisine and dishes (`pipeline/food.json`, `fetch_food.py`) | 15 cuisines, 60 dishes |
| Natural Earth | India's outline, as India sees its borders | simplified for the opening map |

**Data cleaning** (`pipeline/build_app_data.py`):
- **Names:** keeps names in Latin letters, plus the name in the local script.
- **Drops college and community hostels** that OpenStreetMap tags as tourist hostels: 175 of them.
- **Drops duplicates:** 301, with stricter rules for generic names.
- **Labels:** marks pure-veg restaurants.

Every dropped row is listed with its reason in `data/processed/rejected.csv`.

**Pleasant days:** a day counts as pleasant when it is dry (under 5 mm of rain), with a high of 35°C or less that feels like 18–37°C. The feels-like limit lets humid coasts count without counting the dry heat of northern summers. A month's score is the share of pleasant days over 10 years. The results match what travel guides say: Rajasthan is best from October to March, Goa and Kerala from December to February, and Coorg from November to March.

The cleaned tables are in `data/processed/`: `places.csv`, `help.csv`, `services.csv` and `seasons.csv`.

## Project layout

```
index.html, vite.config.ts   app entry and build (one classic script, so it also runs from disk; strict security policy)
src/app/                     shell, routes, saved state, toasts
src/pages/                   Home, Start here, Get ready, Book, Arrive, India, Destination, Place, Trip, People, Profile, Chats, Chat, Safety
src/data/advice.ts           every tip, scam, rule, notice and festival, each with its source and the date it was checked
src/social/                  companion matching (match.ts), demo travellers, chat state
src/components/              maps (Leaflet: places, fly-over, route lines with arrows), opening map, six steps, charts, sheet, icons
src/lib/                     trip model, booking checklist, seasons, distances, dates, filters, links, motion helpers
public/data/                 generated data (do not edit)
pipeline/                    data scripts (Python, standard library only)
data/processed/              cleaned CSVs for analysis
tests/unit/, tests/e2e/      Vitest unit tests, browser tests
docs/                        product plan, research, screenshots
```

## Accounts and the backend

Live at <https://utsav16.github.io/Ghumo_India/>. The backend is a free Supabase project. Design and rules are in [docs/backend.md](docs/backend.md), and the owner's setup steps are in [docs/go-live.md](docs/go-live.md).

- **Sign in or sign up** from the top bar on every page, with Google. The first sign-in creates the account.
  - The account keeps your trip, travel style, booking checklist and saved places, and syncs them between devices.
  - Row-level security means only you can read them.
- **Download your trip** (`#/trip/plan`) once it has a start date and at least one stop:
  - The document holds the route, every day, the bookings in order, what to know in each city, saved places and emergency numbers.
  - Save it as a PDF from the print window, or add it to your calendar as an `.ics` file.
- **Plan it for me** (top of the Plan page): write the trip in a sentence ("7 days in Goa, budget 30k") and it becomes the trip.
  - Signed-in travellers get the AI planner: Gemini's free plan, through a Supabase Edge Function, 5 plans a day each.
  - Everyone else gets built-in rules that run on the device.
- **Customise every city:** choose the stay (a price level and a real place), the places to see and the places to eat.
  - **Budget and prices** shows an estimate for every line, each with its source (Wikivoyage, Seat61, official ticket prices), checked against your budget.
  - There are no live prices: each stay links to today's prices for your dates.
- **Still demo data:** travel-together and chat. They move to the database in stage 2.

## Privacy and safety

- Without signing in, everything stays in this browser. With an account, your trip, travel style, checklist and saved places are stored in the database, where only you can read them. Ghumo India gets only your email address from Google.
- Other travellers would only ever see your first name, country, languages, age range, travel style, and the cities and dates of your trip.
- "Use my location" is only used on the Safety screen and is never stored.
- Ghumo India does not replace emergency services. In an emergency, call **112**.

## Credits and licences

- Places © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The derived files in `public/data/` and `data/processed/` are under the same licence.
- Traveller tips: [Wikivoyage](https://en.wikivoyage.org/) contributors, CC BY-SA 4.0, shortened.
- Weather: [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0. Traveller interest: Wikimedia page views.
- Map tiles: OpenStreetMap data in the Humanitarian (HOT) style, hosted by [OSM France](https://www.openstreetmap.fr/usage/). Free for public, non-profit sites with moderate traffic; a commercial or busy Ghumo India needs a paid tile provider.
- Satellite images in the fly-over: [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2020). CC BY-NC-SA 4.0, **non-commercial use only**; a commercial Ghumo India needs an EOX licence or another imagery provider.
- Destination histories: Wikipedia contributors, CC BY-SA 4.0, shortened.
- Destination photos: Wikimedia Commons; each photo shows its author and licence, linked to its Commons page.
- India's outline: [Natural Earth](https://www.naturalearthdata.com/) (public domain), India's point of view.
- Entry rules and safety advice:
  - [Indian e-Visa site](https://indianvisaonline.gov.in/evisa/tvoa.html) and [GOV.UK foreign travel advice for India](https://www.gov.uk/foreign-travel-advice/india)
  - [ASI order of 2 Dec 2026](https://asi.nic.in/admin/whatsnew/download/1172) and the [Taj Mahal official site](https://www.tajmahal.gov.in/)
  - [WHO on rabies](https://www.who.int/news-room/fact-sheets/detail/rabies) and [Seat61 on Indian trains](https://www.seat61.com/India.htm)
  - [Rajasthan Tourism festivals](https://www.tourism.rajasthan.gov.in/fairs-and-festivals.html) and [timeanddate.com](https://www.timeanddate.com/holidays/india/2027) (2027 holidays, provisional)
  - Wikivoyage city articles (CC BY-SA 4.0, shortened)

  All checked 5 Dec 2026. Rules change: travellers should check them for their own nationality.
- Display font: [DM Serif Display](https://github.com/google/fonts/tree/main/ofl/dmserifdisplay), SIL Open Font License 1.1 (`src/assets/fonts/OFL.txt`).
- [Leaflet](https://leafletjs.com) (BSD 2-Clause), [React](https://react.dev) (MIT), [Vite](https://vite.dev) (MIT).
