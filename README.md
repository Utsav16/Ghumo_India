# Ghumo India

**Live: <https://utsav16.github.io/Ghumo_India/>**

[![The 40-second promo video: click to play](docs/screenshots/promo-poster.png)](https://utsav16.github.io/Ghumo_India/promo.html)

▶ **[Play the 40-second promo video](https://utsav16.github.io/Ghumo_India/promo.html)**, with voice and captions, or [the version without sound](https://utsav16.github.io/Ghumo_India/ghumo-india-promo-no-voice.mp4).
- The files are `public/ghumo-india-promo.mp4` and `public/ghumo-india-promo-no-voice.mp4`.
- The scene-by-scene script is in [docs/video/promo-script.md](docs/video/promo-script.md).

One app for a foreign traveller's whole trip to India:
- **plan it in one sentence**: "7 days in Goa, budget 30k" becomes the complete trip, with dates, a stay in each city, places to see, places to eat, every day and the estimated cost
- **customise every city**: the stay, the places to see and the places to eat, with a price estimate for every line, each with its source, checked against your budget
- **download the whole trip** as a PDF, or add it to your calendar
- **a step-by-step path** in the order things have to happen: check you can go, choose, plan, book, get ready, meet people, arrive, travel safely
- **a fix for each common problem:** what touts say and what to do, arriving at night, closed days, festivals, trip pace, safer journeys, rules on site
- what to see, where to eat and stay, and **the famous places of each city in a suggested order**
- the best time to go, and a booking checklist made from your route, with due dates and links
- **an account** (Google, or email and password) that keeps your trip on all your devices
- travel companions on the same dates, with chat and meetups, and help nearby when something goes wrong

The full plan is in [docs/product-plan.md](docs/product-plan.md), and the competitor research behind it is in [docs/research/travel-apps.md](docs/research/travel-apps.md).

**Status:**
- **Coverage:** 115 destinations in six regions, with real data. The weather charts for the 100 added on 8 December 2026 arrive over about three days, because of the free weather service's daily limit.
- **Live parts:** accounts, sync and the AI planner run on a free Supabase project.
- **Still demo:** companion matching and chat use made-up travellers until they move to the database (stage 2).

| Plan it for me | Search | Sign in | Your trip plan |
|---|---|---|---|
| ![A sentence becomes the complete trip](docs/screenshots/desktop-ai-plan.png) | ![Search as you type](docs/screenshots/desktop-search.png) | ![The sign-in window](docs/screenshots/phone-signin.png) | ![The trip plan to download](docs/screenshots/phone-plan.png) |

| Home | Start here | Get ready | Book | A city's famous places |
|---|---|---|---|---|
| ![Home](docs/screenshots/phone-home.png) | ![Start here](docs/screenshots/phone-start.png) | ![Get ready](docs/screenshots/phone-ready.png) | ![Book](docs/screenshots/phone-book.png) | ![Route through Jaipur's famous places](docs/screenshots/phone-map.png) |

| Arrive | Destination | Travel together | Chat | Trip |
|---|---|---|---|---|
| ![Arrive](docs/screenshots/phone-arrive.png) | ![Destination](docs/screenshots/phone-dest.png) | ![People](docs/screenshots/phone-people.png) | ![Chat](docs/screenshots/phone-chat.png) | ![Trip](docs/screenshots/phone-trip.png) |

![The home page on a wide screen](docs/screenshots/desktop-home.png)

## The design

- **Look:** a premium, photo-led look with India's colours: ivory and ink, peacock teal, saffron, marigold gold and royal indigo. Headings use DM Serif Display, which is embedded so it also works when the app is opened from disk.
- **Navigation:**
  - **Wide screens:** the main sections (Explore, India, Food, Tours, Plan, People, Chats, Safety) run across the top. On the right are Start here, My trip, **Sign in** and an **SOS** button.
  - **Phones:** the sections sit in a floating glass dock at the bottom.
- **A moving Indian landscape behind every page,** drawn in code (`src/components/Scene.tsx`):
  - the Himalaya far away
  - a skyline of the Taj Mahal, Qutub Minar, Hawa Mahal, a Rajasthani fort, India Gate, a South Indian temple tower and chhatris
  - in front, palms, Varanasi's ghats, a Kochi fishing net and a houseboat on the backwaters

  Each layer drifts at its own speed. Clouds, birds, kites and a train pass by, and the colours follow India's season.
- **Photo heroes:**
  - **Home:** a full-screen slideshow of seven landscapes (the Taj, Udaipur, Varanasi, Alleppey, Goa, Coorg, Mehrangarh), slowly zooming and crossfading.
  - **Search:** it answers as you type.
  - **Other pages and destinations:** each opens on a photo banner. Every photo is credited to its author, with its licence.
- **Motion:** everything stays still for people who ask their system for less motion, and with `?still` in the address.

## What it does

**Plan it for me** (top of the Plan page)
- **One sentence:** write your trip, for example "Hey, I want to plan a trip to Goa for 7 days and my budget is around 30k".
- **The complete trip,** shown under the box at once:
  - the route and nights: "7 days" means 6 nights, and a state such as Rajasthan becomes its cities
  - a start date: the one you gave, the 1st of the month you named, or about a month from today
  - **a stay in each city** that suits the price level: hostels and guesthouses on a budget, hotels mid-range, resorts and starred hotels for comfort
  - **places to see** in a good order, and **places for dinner**, with the travel guide's picks first
  - **every day**, and the **estimated cost** against your budget, for example ₹13,950–23,250 for 3 people, within ₹30,000
  - **Download this trip**, and **Undo** to get the earlier trip back
- **The style follows the budget:** when you don't ask for one, the plan uses the best style whose estimate fits. Every assumption is listed, such as "Planned for 3 travellers, from your travel style".
- **Who reads the sentence:**
  - **Signed in:** the **AI planner**, Google's Gemini on its free plan, through a Supabase Edge Function. Each traveller gets 5 plans a day.
  - **Signed out, offline, or when the AI is busy:** built-in rules on your device. They understand cities, states, length, budget ("30k", "1.5 lakh"), travellers, month, dates, pace and interests.
  - **Either way:** the answer is checked before it becomes your trip.

**My trip** (`#/trip`)
- **Dates:** cities, nights and a start date give every stop its dates.
- **Stay, places and food**, on every city:
  - **Where to stay:** a price level (budget, mid-range or comfort) and a real place from the map, or "decide later", with a link to today's prices for your dates.
  - **Places to see:** the famous places that fit your nights are ticked. Tick or untick to make your own list.
  - **Places to eat:** the ones you tick become your dinners in the day plan.
- **Budget and prices:**
  - your budget, how many travel, and the travel style
  - an estimate for every line, with a link to its source, and whether it fits your budget, may go over, or is over (and what to cut)
  - what isn't included (flights to India, visa fees, most entry tickets)
- **Season check:** each stop says whether its dates are a good time to be there, and names the best months if not.
- **Pace check:** nights per city, one-night stops, time in transit and rest days.
- **Warnings on each stop:** closed days (the Taj Mahal on Fridays), notices, festivals and holidays on your dates, and season notes.
- **Getting between cities:** each leg shows distance, rough travel time, links for trains, flights, buses and the road route, and safety and timing notes (daylight for long drives, overnight trains, fog in the north in Dec–Jan, when train bookings open).
- **Route map** with numbered stops and arrows, **Book everything**, popular routes and complete tours as starting points, and Undo.

**Download your trip** (`#/trip/plan`, once the trip has a start date and at least one stop)
- **What it holds:**
  - the route, with where you stay and the journeys between cities
  - every day, with places in order and dinners, and never a place on its closed day: the Taj moves to sunrise before you leave Agra on a Friday
  - the estimated cost, line by line, and the bookings in order, with due dates
  - what to know in each city, your saved places, and emergency numbers (112, 1363)
- **Download PDF** opens the print window, where you choose "Save as PDF". The page prints alone, on white paper.
- **Add to calendar** downloads an `.ics` file for Google, Apple or Outlook. Each stay, travel day and booking deadline becomes an all-day event.

**Your account**
- **Sign in** in the top bar opens a window over the page:
  - **Sign in with Google**, or an email and password, and "Forgot your password?"
  - **Create an account** switches to sign-up: your name, email and password, or **Sign up with Google**
- **What it keeps:** your trip (cities, nights, dates, stays, places, budget, travellers), travel style, booking checklist and saved places, synced between devices.
- **Sync rules:**
  - Changes go out about a second after you make them. Offline, they wait and are sent when you're back.
  - The first time you sign in on a browser that holds a different trip, you choose which one to keep.
  - Another person signing in on the same browser never gets your data.
- **Delete my account** (Account page, two steps) removes the account and everything stored with it straight away, and clears this browser's copy.

**Plan step by step**
- **Home page:** an opening animation (a plane flies a classic route over India and draws it as it goes), the six steps of a trip, the best places for any month with photos, ready-made routes, and every destination.
- **Search, as you type:** cities (also by other names, such as Alappuzha), states with their cities, famous places and dishes. Pick one, or press Enter, and it opens. "taj" opens the Taj Mahal on the Agra page.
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

  Each item has a due date ("By Mon 8 Mar", "Due in 3 days", "Overdue", "Opens Fri 12 Nov") and is ticked off and remembered. Ghumo India links out and is paid by none of these services.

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
- **Book:** a **Do next** list, and the checklist in the order it has to happen, with train booking-opening dates, the Air Suvidha form and an airport-to-hotel plan.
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
- **Best places to eat:** ranked from OpenStreetMap, with Wikivoyage's picks first and chains left out, and **where the food comes from** (Wikipedia).

**Complete India tours** (`#/tours`)
- **Four tours:** Grand India through the 15 classic destinations (38 nights), Classic India in 3 weeks, and North and South India in 2 weeks each.
- **Each tour has:** a route map with arrows, the best months from 10 years of weather, a day-by-day plan (famous places in order, a day of food, a dish each evening, the journeys), and one button to make it your trip.

**Discover**
- **115 destinations in six regions.** The first 15 were chosen by hand. The other 100 are the cities travellers read about most on Wikivoyage over 12 months (`pipeline/pick_cities.py`, ranking in `data/processed/city_popularity.csv`).
  - North (35): Delhi, Agra, Jaipur, Udaipur, Jodhpur, Varanasi, Rishikesh, Amritsar, Leh, Shimla, Manali, Srinagar, Jaisalmer, Lucknow…
  - West (12): Mumbai, Goa, Pune, Ahmedabad, Aurangabad, Nashik, Mahabaleshwar, Vadodara, Matheran, Dwarka, Shirdi, Diu
  - Central (11): Khajuraho, Orchha, Indore, Ujjain, Bhopal, Gwalior, Jabalpur, Pachmarhi, Mandu, Kanha, Bandhavgarh
  - East (11): Kolkata, Darjeeling, Kalimpong, Puri, Konark, Bhubaneswar, Patna, Bodh Gaya, Rajgir, Santiniketan, Sundarbans
  - North-East (9): Guwahati, Kaziranga, Majuli, Shillong, Cherrapunji, Gangtok, Pelling, Tawang, Kohima
  - South (37): Kochi, Alleppey, Hampi, Coorg, Chikmagalur, Gokarna, Bengaluru, Hyderabad, Chennai, Mysuru, Madurai, Ooty, Munnar, Puducherry…
  - **The same detail for every city:** places to see, eat and stay, street food, guides and cars, hospitals and police (OpenStreetMap), the Wikivoyage guide, a short history, a photo, its dishes, and 10 years of weather.
  - **Lighter for now:** the hand-checked cards (scams, closed days, ticket prices and festivals) cover the first 15 cities; the new ones get India-wide advice.
- **The home page** shows 8 destinations per region, with **Show all**.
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
- **Fly over India:** a satellite view of the country.
  - The camera glides from destination to destination, north to south, like a drone: the classic 15, or any region, nearest next.
  - At each stop it frames the famous places, numbered and joined in order with arrows, with a short history, the best months, and buttons to explore it or add it to your trip.
  - You can pause, step back and forth, or tap any destination.
- **Highlights per destination:** the most notable places, ranked by whether the Wikivoyage guide names them (above all in its "See" section), Wikipedia or Wikidata links, UNESCO and ASI status, and opening hours or fees.
- **India in numbers**, and **"When is India at its best?"**: a heatmap of pleasant days by month, for the classic 15 or any region, with a table view.

![India at a glance](docs/screenshots/desktop-india.png)

**Travel together** (demo mode)
- **Profile:** first name, country, languages, age range, travel style. Optional: gender, which enables the women-only setting.
- **Matches:** travellers in the same city on overlapping dates, with a flexibility of ±0, 1, 3 or 7 days.
  - Ranked by days together, shared interests, budget, pace, language and trust (verification and reviews).
  - Each match says why it was suggested, e.g. "In Jaipur with you Fri 12 Mar – Mon 15 Mar (4 days)".
- **Filters:** women only, ID-verified only, speaks my language, one destination.
- **Chat by consent:** a first message is a request that the other person accepts or declines. Women can accept requests from women only.
- **In a chat:** share your route, and the other traveller sees which days you overlap. You can also **propose a meetup** at a public place from the map data.
- **Group chats** for each destination and month on your route, report and block in every chat, and privacy by design: others see only your cities and dates, never where you stay.

**Safety**
- Call 112, plus national helplines: ambulance, police, fire, women (181 and 1091), tourists (1363) and cyber fraud (1930).
- The nearest hospitals and police stations around a destination or your own location.

## How prices are estimated

There are no live prices. Every estimate is a low–high range, marked "estimate", with its source and the date it was read.

| Line | Budget | Mid-range | Comfort | Source |
|---|---|---|---|---|
| A room for the night (2 share a room) | ₹200–800 | ₹2,500–5,000 | from ₹5,000 | Wikivoyage India, "Costs" (read 7 Dec 2026) |
| Food and drinks, per person per day | ₹450 | ₹1,200 | from ₹1,200 | same |
| Getting around a city, per day | ₹100–200 per person | ₹1,800 per group | from ₹1,800 | same |
| Trains between cities | sleeper to 3A | 3A to 2A | 2A to 1A | Seat61's example fares, fitted to a line by distance, ±20% |
| Buses / car with driver | ₹2 per km per person | ₹10 per km per car | ₹10 per km | Wikivoyage India / Wikivoyage Chikmagalur |
| Entry tickets | where official prices are known (the Agra monuments) | | | tajmahal.gov.in, ASI |

Flights to India and between far cities, visa fees and most entry tickets are not estimated. The estimate lists them as "not included", and stays link to today's prices for your dates.

## Run it

```
npm install
npm run build          # type-check, then build into dist/
```

Open `dist/index.html` straight from disk in any browser, or host the `dist/` folder anywhere. `npm run dev` starts Vite's local dev server, if you want live reload while editing.

**Accounts and the AI planner are optional.**
- Without a backend, the app works fully on the browser's own storage, and "Plan it for me" uses the built-in rules.
- To connect your own Supabase project, put its two public values in `.env.local`, which git ignores:

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
```

The owner's setup (the database files, Google sign-in, email, the AI function and its key) is in [docs/go-live.md](docs/go-live.md).

### Rebuild the data

Python 3.10 or newer, standard library only, plus DuckDB for the map-file step (`python -m venv .venv`, then `.venv/Scripts/pip install duckdb`):

```
python -I -X utf8 pipeline/pick_cities.py      # optional: rank candidate cities by Wikivoyage readers, add the top ones
curl -L -o data/raw/pbf/india-latest.osm.pbf https://download.geofabrik.de/asia/india-latest.osm.pbf   # India's map, 1.7 GB
.venv/Scripts/python -X utf8 pipeline/osm_from_pbf.py   # OpenStreetMap places for destinations without map files (about 2 minutes)
python -I pipeline/fetch_osm.py           # ...or the same from the public Overpass servers (fine for a few cities)
python -I pipeline/fetch_wikivoyage.py    # Wikivoyage travel guides
python -I pipeline/fetch_seasons.py       # 10 years of daily weather (Open-Meteo) and monthly Wikivoyage readers; paced to the
                                          # free limits (about 36 new cities a day), so run it again the next day to go on
python -I pipeline/fetch_history.py       # Wikipedia articles, for each destination's short history
python -I pipeline/fetch_photos.py        # one photo per destination, from Wikimedia Commons
python -I pipeline/fetch_food.py          # cuisines and dishes (pipeline/food.json): Wikipedia summaries and photos
python -I pipeline/build_app_data.py      # clean everything, write public/data/ and data/processed/*.csv
npm run build
```

- **The list:** destinations are in `pipeline/destinations.json`, and each step skips what it already has.
- **Adding cities:** add candidates to `pipeline/pick_cities.py` (or entries to `destinations.json`) and their dishes to `pipeline/food.json`, run the steps above, then add their ids to the database's `destinations` table with a new file like `supabase/migrations/20261208120000_more_destinations.sql`. A database test fails until the table and the app agree.
- **Map points:** Wikivoyage's points can be rounded or off. Check new cities against Wikipedia's coordinates: 12 of the 100 were moved (Matheran's point was 45 km from the town), then read again with `osm_from_pbf.py <ids>`.
- **Wikipedia titles:** where a city's plain name is a "may refer to" page (Manali, Puri, Diu…), `TITLES` in `fetch_history.py` and `fetch_photos.py` names the right article. The scripts refuse "may refer to" pages, and the food script prints every title Wikipedia redirects, to check by eye (Siddu, a Himachali bread, redirects to a politician).

### Tests

```
npm run check          # TypeScript
npm test               # 164 unit and database tests
npm run e2e            # 66 browser checks in headless Edge or Chrome on the built app, with its security policy on
npm run e2e:firefox    # ...and screenshots of 27 screens in Firefox
npm run docs:screens   # ...and refresh the screenshots in this README
```

- **Unit tests:** prices, the request reader and the AI answer check, search, completing a trip (stays and dinners), syncing rules, the calendar file, day plans with closed days, trip dates and legs, checklist order and due dates, pace, notices, festivals, entry rules, seasons and matching.
- **Database tests:** the row rules run on real Postgres, in WebAssembly ([PGlite](https://pglite.dev)), with no server. For example, one traveller can't read or change another's trip, signed-out visitors see only the destinations, the AI's daily limit holds, and deleting an account removes only that account's data.
- **Browser checks:** layout and navigation, the sign-in window, the complete trip from a sentence, live search, the trip plan and its PDF, and the moving scene.
- **No open port:** the browser is driven over a pipe. Screenshots go to `tests/e2e/out/`, Firefox shots use `?still`, and CI runs every check on each push before publishing.

## The data

| Source | What | Kept |
|---|---|---|
| OpenStreetMap | places to see, food (restaurants, cafés, street food, sweet shops, bakeries), stays, guides and cars, hospitals and police; for the 100 new cities, read from Geofabrik's India extract with DuckDB | 52,835 places, 21,819 help points |
| Wikivoyage | traveller tips for every destination, and India's typical costs | 115 guides, shortened |
| Seat61 | example train fares by class | 4 routes, for the fare line |
| Open-Meteo (ERA5) | daily weather 2015–2024 | 12 months × each destination (the 100 new ones over about 3 days) |
| Wikimedia page views | Wikivoyage readers by month, 2016–2025, and over the last 12 months to choose the 100 new cities | traveller-interest index, city ranking |
| Wikipedia | each destination's history | 115 short histories |
| Wikimedia Commons | a photo of each destination, and of its dishes | 115 + 150 photos, each credited to its author with its licence |
| Wikipedia (food) | each city's cuisine and dishes (`pipeline/food.json`, `fetch_food.py`) | 28 cuisines, 156 dishes |
| Natural Earth | India's outline, as India sees its borders | simplified for the opening map |

**Data cleaning** (`pipeline/build_app_data.py`):
- **Names:** keeps names in Latin letters, plus the name in the local script.
- **Drops college and community hostels** that OpenStreetMap tags as tourist hostels: 825 of them.
- **Drops duplicates:** 958, with stricter rules for generic names.
- **Labels:** marks pure-veg restaurants.

Every dropped row is listed with its reason in `data/processed/rejected.csv`.

**Pleasant days:** a day counts as pleasant when it is dry (under 5 mm of rain), with a high of 35°C or less that feels like 18–37°C. The feels-like limit lets humid coasts count without counting the dry heat of northern summers. A month's score is the share of pleasant days over 10 years. The results match what travel guides say: Rajasthan is best from October to March, Goa and Kerala from December to February, and Coorg from November to March.

The cleaned tables are in `data/processed/`: `places.csv`, `help.csv`, `services.csv` and `seasons.csv`.

## Accounts and the backend

Everything runs on free plans:

| Part | Runs on | What it does |
|---|---|---|
| The website | GitHub Pages | Static files: the app, the place data and the photos. CI type-checks, tests and builds every push, then publishes. |
| Sign-in | Supabase Auth | Email and password (with email confirmation), or Google. PKCE, so the address bar only ever carries a one-time code. |
| Your data | Supabase Postgres | Profiles, trips, preferences and saved places. Row-level security: each traveller can read and change only their own rows. |
| AI planner | Supabase Edge Function `plan-trip` → Gemini | Turns a sentence into a trip request, in a fixed JSON shape that allows only Ghumo India's cities. Signed-in travellers only: 5 a day each, 300 a day in all. |

- **Database:** `supabase/migrations/` holds the tables, their rules and checks, the AI's daily limit (`use_ai_quota`) and "Delete my account" (`delete_my_account`).
- **The AI function:** its code is `supabase/functions/plan-trip/index.ts`. Its key is a Supabase secret, never in the browser or the repo.
- **The website's security policy** allows only this one Supabase project, and only when the build has one.
- **Design and the sync rules:** [docs/backend.md](docs/backend.md). **Setup steps:** [docs/go-live.md](docs/go-live.md).

## Project layout

```
index.html, vite.config.ts   app entry and build (one classic script, so it also runs from disk; strict security policy)
src/app/                     shell, routes, saved state, toasts
src/pages/                   Home, Start here, Get ready, Book, Arrive, India, Destination, Place, Trip, Trip plan, Account, People, Profile, Chats, Chat, Safety
src/backend/                 Supabase client, sign-in (auth.tsx), sync (sync.tsx, rows.ts), the AI planner call (ai.ts)
src/components/              sign-in window, "Plan it for me", stay, places and food choices, budget panel, maps, charts, icons
src/lib/                     trip model, prices (costs.ts), the request reader (intent.ts), completing a trip, search, calendar file, checklist, seasons, dates
src/data/advice.ts           every tip, scam, rule, notice and festival, each with its source and the date it was checked
src/social/                  companion matching (match.ts), demo travellers, chat state
supabase/migrations/         database tables, row rules, the AI daily limit, account deletion
supabase/functions/          the plan-trip Edge Function (Gemini)
public/data/                 generated data (do not edit); public/privacy.html: the privacy policy
pipeline/                    data scripts (Python, standard library only; DuckDB for osm_from_pbf.py)
data/processed/              cleaned CSVs for analysis
tests/unit/, tests/db/, tests/e2e/   Vitest unit tests, database rule tests (PGlite), browser tests
docs/                        product plan, backend design, setup steps, research, screenshots
```

## Privacy and safety

The full policy is [privacy.html](https://utsav16.github.io/Ghumo_India/privacy.html).
- **Without an account:** everything stays in this browser, and "Plan it for me" runs on your device.
- **With an account:** your trip, travel style, checklist and saved places are stored in the database, where only you can read them. Ghumo India gets your name and email address (with Google, also your profile picture link), never your Google password, contacts or files.
- **The AI planner:** your sentence goes to Google's Gemini. On its free plan, Google may use it to improve its products, so leave out personal details. Ghumo India stores only how many plans you asked for each day.
- **What Ghumo India doesn't do:** no ads, no analytics, no tracking cookies, and no selling of data. You can delete your account and everything in it at any time.
- **Travel together:** other travellers would only ever see your first name, country, languages, age range, travel style, and the cities and dates of your trip.
- **Your location:** "Use my location" is only used on the Safety screen and is never stored.
- **Emergencies:** Ghumo India does not replace emergency services. In an emergency, call **112**.

## Credits and licences

- Places © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The derived files in `public/data/` and `data/processed/` are under the same licence.
- Traveller tips and typical costs: [Wikivoyage](https://en.wikivoyage.org/) contributors, CC BY-SA 4.0, shortened.
- Train fares: [Seat61 on Indian trains](https://www.seat61.com/India.htm).
- Weather: [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0. Traveller interest: Wikimedia page views.
- **Map tiles:** OpenStreetMap data in the Humanitarian (HOT) style, hosted by [OSM France](https://www.openstreetmap.fr/usage/).
  - Free for public, non-profit sites with moderate traffic.
  - A commercial or busy Ghumo India needs a paid tile provider.
- **Satellite images in the fly-over:** [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2020).
  - CC BY-NC-SA 4.0, **non-commercial use only**.
  - A commercial Ghumo India needs an EOX licence or another imagery provider.
- Destination histories: Wikipedia contributors, CC BY-SA 4.0, shortened.
- Destination photos: Wikimedia Commons; each photo shows its author and licence, linked to its Commons page.
- India's outline: [Natural Earth](https://www.naturalearthdata.com/) (public domain), India's point of view.
- Entry rules and safety advice:
  - [Indian e-Visa site](https://indianvisaonline.gov.in/evisa/tvoa.html) and [GOV.UK foreign travel advice for India](https://www.gov.uk/foreign-travel-advice/india)
  - [ASI order of 2 Dec 2026](https://asi.nic.in/admin/whatsnew/download/1172) and the [Taj Mahal official site](https://www.tajmahal.gov.in/)
  - [WHO on rabies](https://www.who.int/news-room/fact-sheets/detail/rabies)
  - [Rajasthan Tourism festivals](https://www.tourism.rajasthan.gov.in/fairs-and-festivals.html) and [timeanddate.com](https://www.timeanddate.com/holidays/india/2027) (2027 holidays, provisional)
  - Wikivoyage city articles (CC BY-SA 4.0, shortened)

  All checked 5 Dec 2026. Rules change: travellers should check them for their own nationality.
- AI planner: [Gemini API](https://ai.google.dev/) by Google, on its free plan, under Google's terms.
- Display font: [DM Serif Display](https://github.com/google/fonts/tree/main/ofl/dmserifdisplay), SIL Open Font License 1.1 (`src/assets/fonts/OFL.txt`).
- Code libraries:
  - [Leaflet](https://leafletjs.com) (BSD 2-Clause)
  - [React](https://react.dev) (MIT)
  - [Vite](https://vite.dev) (MIT)
  - [Supabase JS](https://github.com/supabase/supabase-js) (MIT)
  - [PGlite](https://pglite.dev) (Apache 2.0, tests only)
