# Ghumo: product plan

**One app for a foreign traveller's whole India trip: plan it, find people on the same route, travel safely, and share it afterwards.**

## Status (5 Dec 2026)

**Built:**
- 15 destinations with places, food, stays, guides and cars, tips, and help.
- Season-aware design, with the best time to visit from 10 years of weather.
- A landing page with an opening animation, and a step-by-step path through the whole trip:
  - **Start here:** six steps (get ready, choose, build the route, book, find companions, travel safely), each with its status and the next one marked
  - **Get ready:** entry rules (e-Visa, passport, e-Arrival card, money, health), each with its official source and the date it was checked
  - **Book:** a checklist made from the route, in order, with due dates, booking links and ticks that are remembered
- Each city's famous places in a suggested order, on the map with flowing arrows; the same on the India fly-over and between cities on the trip map.
- A fix for each common problem, sourced and dated (see [research/problems-and-solutions.md](research/problems-and-solutions.md)):
  - the journey in the right order (eight steps, with dates), an entry check by passport, and an Arrive page
  - a guide for each city, and visiting rules and tickets on places
  - pace and stop warnings, and safety notes for each journey
  - "Get home safely", what to do when something goes wrong, and the scams to know
- A Food tab (a day of food on a map, dishes by meal and season, the best places, food history) and four complete India tours with day-by-day plans.
- Trip builder with season checks on each stop.
- Travel together, in demo mode:
  - matching by overlapping dates, ranked and explained
  - chat by request, groups per destination and month
  - shared routes, meetups with RSVPs, report and block

**Next:**
1. The server (Supabase) for real accounts, chat and verification.
2. Hidden-gem score.
3. AI day planner.
4. YouTube videos embedded in the app.

**Research behind these choices:** [research/travel-apps.md](research/travel-apps.md).
- Matching by overlapping dates, chat by consent, and group chats per city.
- Meetups in public places.
- No "people near me" map.
- Free safety and verification.
- Car with driver rather than self-drive.

## Who we build for

Emma, 29, from Berlin, is visiting India for the first time: three weeks in March. She wants Delhi, Agra, Rajasthan, Varanasi and Kerala. Today she juggles 15 apps and blogs. Her questions:

- Which visa do I need?
- Is March too hot?
- How do I book trains?
- What do I eat, and is street food safe?
- Which tuk-tuk price is fair?
- Is it safe as a woman alone?
- Who else is going my way that week?

Ghumo answers all of these in one place, and connects her with travellers whose routes overlap with hers.

The trip has five stages, and the app covers each one: **Dream → Plan → Travel together → On the trip → Share**.

## Features by stage

### 1. Before the trip
- **Visa and entry:** which e-Visa to apply for, the steps, and a link to the official site. A "last checked" date shows on every rule.
- **Best time to go:** each region's seasons (heat, monsoon, cold), crowd level by month, and a festival calendar (Holi, Diwali, Pushkar fair, Onam, Hornbill and more).
- **Restricted-area permits:** some areas need a permit for foreigners, including parts of the North-East, Sikkim, Ladakh and the Andaman & Nicobar Islands. These rules change, so the app links to the official source and shows when it was last checked.
- **Health:** vaccines to ask your doctor about, drinking water, food hygiene, and travel insurance.
- **Money:** cash versus cards, ATMs, UPI One World (the UPI wallet for foreign visitors), tipping, and common prices.
- **Phone:** SIM cards and eSIMs for foreigners, and the documents needed.
- **Packing and dress codes:** what to wear for temples, mosques and gurdwaras, and by season.
- **Budget estimate:** cost per day by city and travel style (backpacker, mid-range or comfort).

### 2. Plan
- **Destination pages,** the "everything in one place" page described below.
- **Route builder:** a multi-city trip with dates, drawn on a map. The legs between cities show train, flight or bus options, journey times and typical costs, with booking links to IRCTC (which has a foreign tourist quota), airlines and bus sites.
- **Day plans:** places in a sensible order, with opening hours and travel time between them.
- **AI trip planner:** it builds the whole route and the day plans from the traveller's dates, budget and interests. It uses only places in Ghumo's database, explains each choice, and replans on request.
- **Budget tracker:** planned spending against actual spending.

### 3. Travel together
- **Profile:** name, country, languages, age range, travel style and interests, plus verification badges.
- **Route matching:** for example, "14 travellers overlap with your route." It finds people in the same city on the same days, and people passing through your stops along the way. Filters cover dates, women only, verified only, language and travel style. How it works is explained below.
- **Groups:** groups are made for a route segment and a set of dates, for example "Jaipur → Udaipur, 12–16 Mar". Anyone can create a group or join one.
- **Chat:** text, photos, shared places, shared routes and polls ("Which day for the desert safari?"). Each person can read the chat in their own language.
- **Combine routes:** members share their routes in the chat, then pick which stops from each route to keep. Ghumo merges them into one group trip; how it works is explained below.
- **Split expenses:** who paid for what, and who owes whom, for the group's hotels and taxis.
- **Meetups:** suggested only in public places, with a safety checklist before meeting someone for the first time.

### 4. On the trip
- **Offline pack:** saved places, maps, tickets, emergency numbers and phrases work with no signal.
- **Live location:** shared only with people you pick, and it switches off automatically after a set time.
- **SOS:** one tap calls 112 and sends your location to your trusted contacts.
- **Scam alerts and fair prices,** by city: known scams such as fake tourist offices, gem scams and shopping commissions, and fair auto-rickshaw and taxi fares.
- **Phrasebook and AI translator:** Hindi plus the local language of each region, with voice.
- **Etiquette:** temples, food, bargaining and photography.
- **Help nearby:** the nearest hospitals with English-speaking staff, police and pharmacies. Embassy contacts, and what to do if you lose your passport.
- **Women's safety:** women-only groups, safer-transport tips, and check-ins with trusted contacts.

### 5. After the trip
- **Trip story:** an automatic route map, photos and notes.
- **Reviews of places,** and private ratings of travel buddies, which feed into trust scores.
- **Shared routes:** publish your route so others can copy it, for example "My 16-day Rajasthan + Varanasi route". Every new route improves the app for the next traveller.

## The place page: everything in one place
| Section | What it shows | Source |
|---|---|---|
| Overview | Photo, summary, why go, time needed, hours, entry fee, dress code | Wikimedia Commons, Wikivoyage, OpenStreetMap |
| When to go | Crowds by month, weather by month, festivals | Wikipedia page views, Open-Meteo |
| Getting there | From the city centre: transport options, time and typical cost | OpenStreetMap routing |
| Places to eat | Restaurants and cafés nearby: cuisine, veg or non-veg, distance | OpenStreetMap; a paid places API later |
| Videos | Top YouTube videos of the place by popular travellers, ranked by views, recency and channel size | YouTube Data API |
| Traveller tips | The "Eat", "Get around" and "Stay safe" sections for the city | Wikivoyage |
| Stays nearby | Homestays, hostels and hotels, with booking links | OpenStreetMap, booking partners |
| Hidden gems nearby | High-quality places that few people visit | Ghumo's own score |
| Who's going | Travellers with this place on their route around the same dates (only those who allow it) | Ghumo's route matching |

## How route matching works
A trip is a list of stops, each with a place and arrival and departure dates. Two trips **overlap** when either of these is true:
1. **Same stop:** their stops are within 30 km of each other and their dates overlap, plus or minus the flexibility each person set.
2. **On the way:** one traveller passes within 30 km of the other's stop or route leg on those days.

Matches are ranked by days shared, closeness and shared interests, after the traveller's filters are applied. In the database this uses PostGIS distance checks plus date-range overlaps. Matches are recalculated whenever a trip is saved, and again every night.

**Privacy:** strangers see only the city and a date window, never exact places, times or live location.

## How combining routes works
1. Members share their routes in the group chat as cards.
2. **Combine** opens a timeline with each member's stops in a different colour, and everyone ticks the stops they want.
3. Ghumo orders the chosen stops by date and geography, then flags clashes (for example, "two places 400 km apart on the same day"). It also estimates travel times.
4. The AI suggests the best merge, for example "Meet in Jaipur on 12 Mar, travel together to Udaipur, split at Ahmedabad."
5. The result becomes a shared group trip that members can edit and vote on. Each member can copy it back into their own trip.

## AI features
| Feature | What it does |
|---|---|
| Trip planner | Builds routes and day plans using tools that search Ghumo's own data (places, distances, hours), so it cannot invent places |
| Group merge planner | Suggests how to combine members' routes, and where to meet and split |
| Chat translator | Each member reads the chat in their own language |
| Safety assistant | Flags likely scams, harassment and fake profiles for human moderators |
| Ask Ghumo | Answers about visas, permits, etiquette and transport, from official pages and Wikivoyage, with sources |
| Place summaries | Short "why go and what to know" text built from Wikivoyage and the place's facts |

The model is Claude. The cost is roughly US$0.15 per full trip plan on the top model. A cheaper model can be chosen later for high-volume work like translation and moderation.

YouTube does not give apps access to other people's video transcripts. So the app shows the videos themselves (embedded player, no autoplay), and builds tips from Wikivoyage.

## Data analysis features
These are the analyst half of the portfolio.
- **Hidden-gem score:** quality signals (heritage status, Wikivoyage mention, ratings) against popularity (page views, review counts).
- **Seasonality and crowd index:** for each place, by month, from page views and weather history.
- **Route flows:** which cities foreign travellers combine, and in what order, shown as a flow chart and a heat map.
- **Matching metrics:** how often a trip gets matches, how many people join groups, and whether groups lead to trips together.
- **Budget model:** typical cost per day by city and travel style.
- **Data-quality report:** coverage and errors in each source. The first version is already in `data/processed/rejected.csv`.
- **Public "India travel trends" dashboard.**

## Data sources (free first)
| Need | Source | Terms |
|---|---|---|
| Places, restaurants, hospitals | OpenStreetMap | ODbL licence, credit required |
| Traveller tips | Wikivoyage | CC BY-SA 4.0, credit required |
| Facts and IDs | Wikidata | CC0, free to use |
| Popularity and seasons | Wikimedia page-views API | Free |
| Photos | Wikimedia Commons | Licence per photo, credit required |
| Weather and climate | Open-Meteo | Free, no key |
| Videos | YouTube Data API v3 | Free key. About 100 searches a day, so results are collected in batches. Stored data is refreshed or deleted within 30 days, and videos play only in YouTube's player |
| Trains, flights, buses | Booking links (IRCTC, airlines, bus sites) | Official booking APIs need partnerships |
| Visa, permits, rules | Official government pages | Checked by hand, with a "last checked" date |

## Safety, trust and the law
- **Verification:** email and phone first, ID checks through a verification service later. Badges show what was checked.
- **Location privacy:** strangers never see exact location. Live location goes only to people you choose, and it expires.
- **Moderation:** block and report on every profile and message, AI flags, and a moderator console (like the CareOps ops console).
- **Who can join:** adults only (18+). Women-only groups are available, and so is a filter for verified travellers only.
- **Laws:** India's Digital Personal Data Protection Act applies, and so does GDPR for users in the EU and UK. So does each data source's licence. Ghumo is not a travel agent: bookings happen on partners' sites.
- **For you:** before this becomes a public product, check your employer's policy on outside work, and build it on a personal laptop.

## Architecture
- **Web app:** works on laptops for planning and installs on phones. Built with React + TypeScript (Vite), with a map, and works offline for saved trips.
- **Backend:** Supabase, the same setup as CareOps:
  - Postgres with PostGIS, for places, trips and matching
  - logins
  - Realtime, for chat and live location
  - Storage, for photos
  - Edge Functions, which hold the Claude and YouTube keys
  - row-level security on every table
- **Phone apps:** Android and iOS through Capacitor. This adds what a web page cannot do: location tracking in the background, push notifications and a reliable SOS.
- **Data pipeline:** the current Python scripts, extended to load Postgres on a schedule (videos at least every 30 days).
- **Maps at scale:** a hosted tile provider, or self-hosted Protomaps, instead of OpenStreetMap's volunteer tile servers.

## Build order
| Phase | What gets built | Needs from you |
|---|---|---|
| 1. Plan India | About 15 destinations popular with foreign travellers. Place pages with places to eat, tips, videos and hidden gems. Route builder with travel legs. AI trip planner | A YouTube API key (free, Google Cloud) |
| 2. Accounts and sharing | Logins, trips saved to the cloud, shareable trip links, copying public routes | A new free Supabase project |
| 3. Travel together | Profiles, verification, route matching, groups, chat, combining routes, expense splits, moderation | Testers |
| 4. On the trip | Offline pack, live location, SOS, translator, scam alerts, Android app | Android phone for testing |
| 5. Community and trends | Trip stories, reviews, published routes, public trends dashboard | Real users |

**Starter destinations** (popular with foreign travellers, plus the four already built):
- **North:** Delhi, Agra, Jaipur, Udaipur, Jodhpur, Varanasi, Rishikesh
- **West:** Mumbai, Goa
- **South:** Kochi, Alleppey, Hampi
- **Already built:** Coorg, Chikmagalur, Gokarna
