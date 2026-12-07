# What to add next: feature research (5 Dec 2026)

> **Update (5 Dec 2026):** the fixes in section 1 and the problem features in 2b are built. [problems-and-solutions.md](problems-and-solutions.md)
> maps each problem to its solution in the app, and lists what is left and why.

**Method.** Three web-research passes, each reading pages directly. Search engines blocked automated queries, so pages were reached by direct address, site search, Wikipedia references and app-store listings.

| Pass | Pages read | Mainly |
|---|---|---|
| Features of the leading travel apps and sites | about 85 | feature pages, App Store listings and reviews, Trustpilot, blogs |
| Practical facts for foreign visitors to India | about 55 | official: PIB, RBI, Bureau of Immigration, e-Visa portal, ASI, Indian Railways, NDMA, IMD, Delhi Airport, Rajasthan Tourism; plus UK FCDO, CDC, TravelHealthPro |
| AI and data features, and open data for India | about 110 | product pages, TechCrunch, research papers (arXiv), API docs |
| Problems foreign visitors report | 41 | Wikivoyage country, city and rail pages; Seat61; UK, Canada and CDC advisories; travel blogs (Broke Backpacker, Goats on the Road, Adventurous Kate, Hippie in Heels, Rough Guides, World Nomads, Nomadic Boys, Curb Free with Cory Lee) |

The last pass could not load any forum (Reddit, Tripadvisor and IndiaMike were blocked), so it has no forum evidence. Several of its blog sources date from 2014–2022; section 2b marks these.

**Read with care.**
- Several official Indian sites (NPCI, IRCTC, DMRC, MHA, tourism.gov.in, data.gov.in) need JavaScript and could not be read.
- Facts dated after mid-2026 come only from the pages listed here. Re-check each one at its source before it goes into the app.
- Vendor figures are the vendors' own claims.

Tags: **[AI]** uses a model · **[Data]** a data-analysis piece · **[Server]** needs the backend · **[Key]** needs an API key or affiliate account · size **S / M / L**.

## 1. Fix now: facts that changed

These are missing from the Get ready page and the booking checklist built today.

| What changed | Source | Where it goes in Ghumo |
|---|---|---|
| **Air Suvidha 2.0 health self-declaration** is mandatory for international arrivals (Ebola outbreak). It covers 21-day travel history and symptoms, can be filed up to 24 h before arrival, and is **free**; paid look-alike sites exist. Official portal only: https://airsuvidha.civilaviation.gov.in/ | PIB PRID=2277648 (25 Jun 2026), PRID=2289355 (25 Jul 2026); still listed by UK FCDO (26 Nov 2026) | Get ready; a checklist item due 24 h before arrival; scam warning |
| **Delhi monuments:** from 4 Dec 2026 to 21 Mar 2027, 11 ASI monuments (Red Fort, Qutub Minar, Humayun's Tomb, Hauz Khas, Jantar Mantar, Purana Qila, Kotla Firoz Shah, Safdarjung's Tomb, Tughlaqabad, Sultan Garhi, Khan-i-Khana) take only the India Biennale Pass (day ₹100, 3 days ₹200, week ₹400). Purana Qila is closed 6–7 Dec 2026 | ASI order F.T-19027/17/2026-M-55574 (2 Dec 2026), https://asi.nic.in/ | Delhi page and place cards (date-aware notice) |
| **Trains:** online Tatkal (from 1 Jul 2025) and the first 15 minutes of booking opening (from 1 Oct 2025) are Aadhaar-only. Foreign visitors should use the Foreign Tourist quota (bookable up to 365 days ahead, against 60 days general), an International Tourist Bureau (11 cities; New Delhi's is open 24×7), or a station counter. Indrail passes ended in 2017 | PIB PRID=2135694, PRID=2166889, PRID=2065879; indianrail.gov.in quota and ITB pages | Checklist "between cities" items; a train guide for foreigners |
| **Customs, Baggage Rules 2026:** ₹25,000 duty-free for foreign tourists; one laptop free | PIB PRID=2222384 (2 Feb 2026) | Get ready, Money section |
| **Satellite phones and GPS devices** are illegal without a licence, even in transit (possibly including handheld or cycling GPS) | UK FCDO (26 Nov 2026) | Get ready, packing warning |
| **Taj Mahal:** closed every Friday; open from 30 min before sunrise to 30 min before sunset; foreigners ₹1,100 (₹50 less online), mausoleum ₹200 extra; drones banned | https://www.tajmahal.gov.in/ | Agra route (warn if the day is a Friday), place card |
| **Visa on arrival** is only for Japan, South Korea and the UAE (with conditions); Nepal and Bhutan need no visa | Bureau of Immigration | Get ready, as an entry check by nationality |

## 2. What to add, by trip stage

### Before the trip
1. **Entry check by nationality:** e-Visa or visa on arrival, the entry airport allowed (39 for e-Visa), and the Pakistan-origin rule. S. Source: Bureau of Immigration, e-Visa portal.
2. **Countdown to arrival:**
   - e-Visa: 4 to 120 days before
   - e-Arrival card: in the last 72 h
   - Air Suvidha: in the last 24 h
   - how to get from the airport into the city

   Built from the existing checklist. S.
3. **Health checklist:**
   - vaccines: hepatitis A, typhoid, MMR, plus some for certain travellers
   - malaria areas, and the dengue season
   - yellow-fever certificate if arriving from a risk country
   - counterfeit rabies-vaccine alert

   S. Sources: CDC (25 Aug 2026), TravelHealthPro (2 Dec 2026).
4. **Money, "pay like a local":**
   - cards are widely accepted
   - UPI prepaid wallets for visitors (merchant payments only, up to ₹2 lakh; refund the balance before leaving)
   - offline rupee converter using Frankfurter (free, no key)

   S. The current details of UPI One World could not be verified.
5. **Phone and internet guide:**
   - SIM and eSIM: not verified yet
   - station Wi-Fi needs a number that can receive SMS
   - only trust PM-WANI hotspots

   S.
6. **Packing list** from the trip's weather, activities and temple dress codes. S, [AI]-light.
7. **Budget estimator** from a price basket we publish: entry fees (Taj ₹1,100), metro fares from GTFS, and meals, shown as ranges with dates. M, [Data].
8. **Festival and holiday calendar on trip days**, with crowd, closure and price flags:
   - public holidays
   - Rajasthan festivals
   - Hornbill
   - Simhastha Kumbh, Nashik 2027

   M, [Data]. No official feed exists.
9. **Permit warnings (PAP, RAP, ILP)** for north-east states, Andaman and parts of the Himalaya, for when Ghumo adds those places. S.

### Plan
10. **Day-by-day scheduler:** opening hours, closed days, travel times and rest, with an "optimise the order" button. An LLM turns wishes into rules and a solver builds the plan. LLMs alone rarely make feasible plans (GPT-4: 0.6% on the TravelPlanner benchmark), while an LLM plus a solver reached 93.9%. L, [AI], high portfolio value.
11. **AI trip assistant tied to Ghumo's own data:**
    - it may name only places that exist in our tables, and a validator rejects any other name
    - it cites its sources and says when it does not know
    - its accuracy is measured

    L, [AI].
12. **"Travellers like you" suggestions** from place embeddings (Wikivoyage text, Wikidata types), mixed so they do not only push the busiest sights (overtourism). M, [AI].
13. **Import places from a YouTube link:**
    - read the transcript and match place names to our places
    - YouTube Data API: 10,000 units a day; data must be refreshed or deleted within 30 days

    M, [AI], [Key].
14. **Plan together:**
    - shared trip with edit or view rights
    - polls and comments

    L, [Server].
15. **Export:** PDF, calendar file (.ics), GPX/KML and a Google Maps list. S.
16. **Door-to-door options for each leg** (train, bus, flight, car) with typical times and fares, like Rome2Rio. M, [Data]. datameet/railways is CC0 but old.
17. **Train guide for foreigners:**
    - Foreign Tourist quota, ticket statuses explained (RAC, waitlist), and charts now prepared 8 h before departure
    - a calculator for when booking opens

    S.
18. **Best time to visit, with sliders** for weather, crowds, air quality and price. M, [Data].

### Book
19. **Tours and experiences with free cancellation shown**, through affiliate programmes (GetYourGuide, Viator, Klook). M, [Key].
20. **Stays with tax-inclusive totals**, and a filter for female-only dorms (Hostelworld, Booking.com). M, [Key].
21. **Document wallet** (e-Visa, passport copy, tickets, insurance) that works offline and is kept only on the phone. M.
22. **Price alerts and fare insights.** Low priority: no free flight-price API exists.

### On the trip
23. **Offline trip pack.** An installable web app holding the plan, places, city maps, checklist and emergency numbers. Google's offline maps do not cover walking or transit. M, high value.
24. **Airport arrival guides:**
    - Delhi: Airport Express from T3 (04:45–23:30, about 25 min to New Delhi), Magenta Line for T1, prepaid taxis, and app-cab pickup points
    - other airports later

    S.
25. **Fair-fare checker** for autos and taxis: the official fare formula times the route distance, shown as a range. No India product does this. M, [Data], distinctive. The official fare notices still need to be found.
26. **Scam alerts by city and hotspot:**
    - station touts, and fake "emergency visa" agents
    - paid look-alike Air Suvidha sites, card skimming, drink spiking with methanol

    S.
27. **Alerts for each trip day, plus re-planning:**
    - official alerts (SACHET CAP feed, IMD warnings), rain forecasts (Open-Meteo), and Delhi's pollution stage (GRAP)
    - repair only the broken part of the plan, which research shows is nearly as good as starting again

    M–L, [AI], [Data].
28. **Live train status and ticket status in plain English**, by linking to the official apps (RailOne, NTES, Where is My Train by Google). No scraping. S.
29. **Get-off alarm on trains and buses** (GPS against station locations; works offline). M.
30. **Language help:**
    - a phrasebook for each region, and a "show the driver" card with the address in local script (OSM names)
    - menu and sign translation with IndicTrans2 (22 Indian languages, MIT licence), plus a dish glossary

    M, [AI].
31. **Name a landmark from a photo:**
    - match against Wikimedia Commons photos of Wikidata monuments, then re-rank by GPS distance
    - says "not sure" when unsure

    L, [AI].
32. **AI audio guide along each city's famous-places route:**
    - text to speech from cited Wikipedia and Wikivoyage text, which stays CC BY-SA
    - every claim must be traceable to a source sentence

    M, [AI].
33. **Safety additions:**
    - live location shared with a contact, and a ride log (number plate, driver)
    - an "I've been scammed" flow: 1930, the grievance portal (needs an Indian number), tourist police in 15 states
    - the 1363 tourist helpline in 12 languages

    M.
34. **Shared costs in companion groups**, with rupee conversion. M, [Server].
35. **Toolkit for women travellers:** the ladies' quota on trains, women's seats on buses, and female-only dorms. S.
36. **Accessibility:**
    - screen-reader audit (WCAG)
    - wheelchair access from OSM
    - more interface languages, starting with the 12 the 1363 helpline offers

    M.

### After the trip
37. **Trip recap:** map, days and photos; a shareable guide; a "been there" map. M.
38. **Travellers' tips and reviews**, with moderation and a count of how many reviews each summary is based on. L, [Server].

## 2b. More features from the problems travellers report

Ranked by how many sources raise the problem and how bad it is. Each row adds to, or sharpens, the list above. Source keys are explained at the end of this section.

| # | Problem | Feature | Size | Sources |
|---|---|---|---|---|
| 39 | Touts with fake "official" help: "hotel closed", "train cancelled", fake tourist offices | **Scam radar for each city**: the exact lines touts use, with the right reply. Pushed on arrival at airports and stations, with a "Verify" button showing the real office (Ministry of Tourism, 88 Janpath; the New Delhi International Tourist Bureau above platform 1) | S | WV-Delhi, Seat61, BB-Tips, AK, RG-Tips, WV-Varanasi |
| 40 | Late-night arrival, touts posing as prepaid-taxi desks | **Arrival mode**: steps from immigration to the car, the fare to expect, the prepaid-receipt rule (hand it over only at the destination), a code word agreed with the hotel driver, and a checklist for after midnight | S | WV-India, WV-Delhi, FCDO, WV-Kochi |
| 41 | Harassment of women, worst at night and in transit | **Safety in context**: "after dark" flags on places and routes; women-only options in each city (Delhi Metro first coach, Mumbai ladies' coaches, ladies' quota on trains); a "get me home safely" button | M | FCDO, CA, WV-Delhi, AK, WN-Women |
| 42 | Stomach upsets ("Delhi belly") | **Eating safely**: hints on food places, a "first-week mode" that puts busy places cooking to order first, and a self-care card with warning signs and the nearest pharmacy and private hospital | S | WV-India, WN-Belly, CDC, RG-Tips |
| 43 | Unfair fares; apps missing in places (Goa bans app cars) | **Fair-fare tool** (sharpens #25): the meter formula, the usual haggled range, the nearest prepaid stand, and a "what did you pay?" prompt that keeps the ranges current. Shows which apps work in each city | M | WV-Delhi, WV-Agra, WV-Jaipur, WV-Mumbai, WV-Goa |
| 44 | Gem and carpet scams, commission shops | **Shopping guard**: fixed-price government emporiums in each city, red-flag rules ("anyone who asks you to carry or ship goods is running a scam"), warnings about copycat shops, and souvenir price ranges | S | WV-Jaipur, WV-Agra, CA, WV-Rishikesh |
| 45 | Too many cities, tiring transfers, culture shock | **Pace check in the trip builder**: warn above about one city per 3 days, show total hours in transit, offer rest days, and suggest a gentle first stop | S | RG-Tips, HiH-100, BB-Tips, AK |
| 46 | Roads are the biggest physical risk | **Safety ranking of transport**: train first, then a car with driver by day, then bus. Flag overnight bus legs and night drives | S | WV-India, CDC, FCDO, RG-Around, CA |
| 47 | Theft and drugged snacks on overnight trains and buses | **Overnight-journey checklist**, sent the evening before: lock and chain your bag, tips for your berth, ticket saved offline, the 139 railway helpline and RailMadad, and a polite way to refuse food | S | WV-Rail, WV-Jodhpur, FCDO, CA |
| 48 | Seasonal closures: Goa beach shacks and diving, Hampi ferries, monsoon floods | **"Open this month?" on places and stays**, a monsoon banner, spare days, and indoor alternatives | M | WV-Goa, WV-Hampi, WV-Mumbai, FCDO |
| 49 | Surprises at monument gates | **Ticket card**: foreigner and Indian prices side by side, combined tickets (Jaipur ₹1,000, Hampi ₹600), closed-day warnings in the trip builder, items not allowed and where the lockers are, official booking links only, and "arrive at opening time" | S | Taj, WV-India, WV-Jaipur, WV-Hampi, WV-Varanasi |
| 50 | What to wear, temple rules, sites closed to non-Hindus | **Visiting rules on religious sites** (entry, head cover, shoes, phone and camera, lockers), and "what to wear today" in the day plan | S | WV-India, RG-Tips, WV-Varanasi, CFCL-Delhi |
| 51 | Scams at spiritual sites, risky yoga schools | **Alerts on ghat and temple pages**, and a checklist for choosing a yoga school in Rishikesh | S | WV-Varanasi, WN-Safety, RG-Tips, WV-Rishikesh, CA |
| 52 | Hospital bills, insurance claims, police reports | **Better hospital results**: private or government, 24-hour casualty, international desk. A claim kit (itemised bill, discharge summary, police report, call your insurer first) and a lost-passport flow | M | CA, WV-India, HiH-100, CDC, FCDO |
| 53 | Dog bites (rabies), monkeys | **"Bitten or scratched?" flow** (rabies vaccine within 24 h; counterfeit-vaccine warning), and monkey hotspots on place pages | S | CDC, WV-India, WV-Hampi, WV-Rishikesh |
| 54 | Local rules: dry days and states, drinking ages, vapes banned, no meat in Rishikesh, cannabis illegal, drones | **Local-rules card for each destination**, plus packing warnings (vapes, drones, satellite phones) | S | WV-India, FCDO, WV-Rishikesh, WV-Gokarna, Taj |
| 55 | Drownings: rip currents, no lifeguards | **Swimming safety by month on beach pages**, a "no lifeguard" flag, and life-jacket reminders | S | FCDO, WV-Goa, WV-Gokarna, WV-Mumbai |
| 56 | Noisy, tout-heavy areas to stay; power cuts | **Neighbourhood guide for each city**, stay filters (24-hour desk, power backup), rush-hour warnings | M | AK, BB-Tips, WV-Varanasi, WV-Mumbai |
| 57 | Wrong airport (Mumbai and Goa each have two), 15 kg bags, winter fog | **The exact airport and transfer time on each leg**, a baggage reminder, and fog buffers in Dec–Jan | S | FCDO, WV-Goa, WV-India, WV-Agra |
| 58 | LGBTQ+ travellers unsure what is safe | **LGBTQ+ card for each destination** (local norms, venues and events, dating safety), and an opt-in, private preference in companion matching | S | NB, WN-LGBTQ, FCDO, CA |
| 59 | Wheelchair users: long walks, cobbles, interiors out of reach | **Access profile for each famous place** (step-free route, surfaces, distance from the drop-off, toilet), and a "less walking" plan. One author only | M | CFCL-Agra, CFCL-Delhi |
| 60 | Few clean toilets | **Toilet layer on the map** (OSM `amenity=toilets`, malls, cafés), and a short explainer on squat toilets | S | RG-Advice, WV-Rail |
| 61 | Who to tip, and how much | **Tipping guide** for each service | S | WV-India, RG-Around, WV-Rail, WV-Delhi |
| 62 | Staring and selfie requests wear people down | Set expectations in Start here; cards with polite refusal phrases; quieter times at busy sights | S | BB-Tips, HiH-100, WN-Safety |

**Conflicts and checks from this pass:**
- **Train booking window.** Seat61 and Wikivoyage's rail page say 60 days, which matches PIB (Oct 2024); older pages say 120 days or 4 months.
- **Tatkal share of seats.** Sources give 10% or 4%.
- **Foreign Tourist quota fare.** Sources disagree on whether it costs the same or slightly more.
- **Cleartrip.** Some sources recommend it; Seat61 says it fails for overseas visitors.
- **Stale figures.** Many Wikivoyage prices are old (Goa 2022; Hampi 2009–2023).
- **Medical text.** Check the home rehydration recipe against WHO advice before showing it, and have a clinician review all medical text.

**Source keys:**
- **Wikivoyage**, https://en.wikivoyage.org/wiki/ followed by the page name:
  - WV-India `India`, WV-Delhi `Delhi`, WV-Agra `Agra`, WV-Jaipur `Jaipur`, WV-Jodhpur `Jodhpur`
  - WV-Varanasi `Varanasi`, WV-Rishikesh `Rishikesh`, WV-Mumbai `Mumbai`, WV-Goa `Goa`, WV-Kochi `Kochi`
  - WV-Hampi `Hampi`, WV-Gokarna `Gokarna`, WV-Rail `Rail_travel_in_India`
- **Rail guide:** Seat61 https://www.seat61.com/India.htm
- **Government advice:**
  - FCDO https://www.gov.uk/foreign-travel-advice/india/safety-and-security
  - CA https://travel.gc.ca/destinations/india
  - CDC https://wwwnc.cdc.gov/travel/destinations/traveler/none/india
  - Taj https://www.tajmahal.gov.in/
- **Blogs and travel guides:**
  - BB-Tips https://www.thebrokebackpacker.com/india-travel-tips/
  - AK https://www.adventurouskate.com/solo-female-travel-in-india-is-it-safe/
  - HiH-100 https://hippie-inheels.com/100-india-travel-tips/ (2020)
  - RG-Tips, RG-Advice and RG-Around https://www.roughguides.com/india/travel-tips/, /travel-advice/ and /getting-around/
  - WN-Safety, WN-Women, WN-Belly and WN-LGBTQ: World Nomads India pages (2019–2025)
  - NB https://nomadicboys.com/gay-india/
  - CFCL-Agra and CFCL-Delhi: Curb Free with Cory Lee (2019)

## 3. Data-analysis and AI showcase

These are the strongest pieces for a data-analyst and AI portfolio.

| # | Piece | Data | Shows |
|---|---|---|---|
| D1 | **Foreign tourist arrivals dashboard** | Ministry of Tourism (via Wikipedia; original PDFs blocked) | Seasonality by source country, and recovery since COVID: 10.93M arrivals in 2019, 9.95M in 2024 (about 91%). Top markets in 2024: US, Bangladesh, UK |
| D2 | **Which states foreign visitors go to** | same | 20.94M state visits in 2024; Maharashtra 17.6%, West Bengal 14.9%; why visits are more than arrivals |
| D3 | **Monument crowd forecast** | ASI visitor counts (to find), holidays (`holidays` library, MIT), weekdays, seasons | A forecast, checked against past data |
| D4 | **Best-time model with sliders** | ERA5 weather (already used) plus D3 and D5 | Combining several measures, with weights the user controls |
| D5 | **Air-quality calendar** | Open-Meteo CAMS (about 45 km grid), OpenAQ stations | Chance of a poor-air day by city and month, and how the model compares with stations |
| D6 | **Where you can get by transit from your hotel** | Delhi Open Transit Data (GTFS), Kochi Metro GTFS, Bengaluru BMTC GTFS (ODbL) | Travel-time maps, plus a data-quality report on each feed |
| D7 | **Place-data quality audit** | OSM against Overture (with a confidence score) and Foursquare OS Places (with closure dates) | Coverage, how complete opening hours are, staleness. A classic analyst piece |
| D8 | **Rail links between tourist hubs** | datameet/railways (CC0) | Direct and overnight trains between hubs |
| D9 | **Our own cost index** | Our price basket, Frankfurter exchange rates | A transparent basket instead of buying Numbeo data (US$260 a month) |
| D13 | **AI quality dashboard** | Our own logs | Validator rejections, plan feasibility, how much re-planning changes, user edits |

## 4. Free and open data for India

| Source | What | Licence / limits | Enables |
|---|---|---|---|
| Open-Meteo | forecasts, ERA5 history, air quality | CC BY 4.0; free for non-commercial use (10,000 calls a day) | alerts, D4, D5 |
| OpenAQ v3 | air-quality station readings | key needed; 60 calls a minute | D5 |
| IMD API | city forecasts, district warnings, cyclones | needs registration; terms not shown | alerts |
| SACHET (NDMA) | official alerts in CAP format, 12 languages | free; the IMD RSS feed was empty when checked | alerts |
| GOV.UK FCDO content API | India travel advice as JSON, with `updated_at` | free; licence not checked | Get ready, safety |
| Wikidata, Wikivoyage listings, Wikimedia Commons | places, listings with coordinates and hours, images | CC0, CC BY-SA 4.0, per file; Wikimedia limits 200 a minute with a user agent | assistant, audio guide, photo matching |
| OpenStreetMap / Overpass / Nominatim | places, hours, roads | ODbL; Nominatim 1 request a second | most features |
| Overture Places | about 88M places | CDLA-Permissive-2.0; mixing with OSM may bring in ODbL | D7 |
| Foursquare OS Places | 100M+ places, closure dates | Apache 2.0 | D7 |
| OpenTripMap | 10M+ attractions | ODbL; 5,000 a day, non-commercial | discovery |
| Delhi Open Transit Data, Kochi Metro, BMTC GTFS | timetables, fares | custom terms, custom terms, ODbL | D6, budget |
| datameet/railways | stations, trains, timetables | CC0, old snapshot | D8, legs |
| Frankfurter | exchange rates including INR | free, no key | money, budget |
| IndicTrans2 (AI4Bharat) | translation for 22 Indian languages | MIT | language help |
| Google Landmarks v2 | 5M landmark images | CC BY / CC0 | photo matching (testing) |
| YouTube Data API | video details | 10,000 units a day; keep data 30 days at most | import from video |
| Google Places (paid) | places, hours, reviews | India pricing: 35,000 free a month; reviews cannot be stored | optional |

## 5. Pitfalls to avoid
- **Paywalls on the essentials.** Offline maps, alerts and route optimisation are often paid features elsewhere. Keep safety and offline use free.
- **Stale or wrong data.** Date every fact and show "checked on". Test every data feed for gaps; the IMD alert feed was empty when checked.
- **Invented answers.**
  - Only name places from our own data, and validate every answer.
  - A company is liable for what its bot says (Moffatt v. Air Canada).
  - Meta bars general-purpose AI assistants from the WhatsApp Business API from 15 Jan 2026.
- **Hidden fees and pre-ticked add-ons.** Hopper paid US$35M to settle FTC charges (Jul 2026). Always show total prices.
- **Fake reviews.** Which? (2019) estimated about one in seven sampled Tripadvisor reviews looked fake. Show how many reviews a summary is based on.
- **Locking foreigners out.** Aadhaar-only steps, SMS codes to foreign numbers and apps that only work in India.
- **Licences.** ODbL and CC BY-SA require sharing on the same terms. Open-Meteo, OpenTripMap and the main Overpass server allow non-commercial use only.
- **Privacy.** India's data-protection law (DPDP Act) comes into force in stages: 13 Nov 2025, 13 Nov 2026 and 13 May 2027. Keep location data to a minimum and store documents only on the phone.
- **Lookalike apps.** Link only to official apps, for example "Where is My Train - by Google" and not its ad-filled copies.

## 6. Not verified or conflicting
- **Payments and phones:**
  - UPI One World today: which issuers, airports and countries. RBI's text still says "G-20 countries, select airports, to start with", while 2024–26 news reports say wider.
  - SIM and eSIM rules and plans for tourists; ATM limits; tipping norms.
- **Trains:**
  - registering on IRCTC with a foreign number
  - whether the Foreign Tourist quota can be booked online
  - whether RailOne accepts foreign numbers
- **Other services and facts:**
  - Official auto and taxi fare notices by city.
  - ASI fees outside Agra; whether foreigners pay the flat Biennale rate.
  - Licences for the data.gov.in and CPCB APIs.
- **Sources that disagree:**
  - Permit lead time: BOI says 30 days from abroad or 15 days in India; FCDO says 3 months.
  - Number of e-Visa ports: 39 airports, 33, or 38, depending on the page.
  - e-Arrival card: BOI says "can"; FCDO says "must".
  - Taj night-viewing dates on the official site are out of date.
- **Vendor claims:** GuideGeek's drop in hallucinations from 14% to 2%; Airbnb's roughly 40% of support issues resolved without a person.

## 7. Key sources
- **Official, India:**
  - PIB press releases PRID 2277648, 2289355, 2222384, 2135694, 2166889, 2065879, 2140614, 2141145, 2205228, 2265295, 2083793, 2200328, 2223765, 2274249, 2337619, 2331564, 2331200, 2344557, 2331006, 2148431 (https://www.pib.gov.in/)
  - RBI PPI Master Directions: https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12156
  - Bureau of Immigration: https://boi.gov.in/
  - e-Visa: https://indianvisaonline.gov.in/evisa/tvoa.html
  - ASI: https://asi.nic.in/ and https://www.tajmahal.gov.in/
  - Indian Railways: https://www.indianrail.gov.in/
  - Delhi Airport: https://www.newdelhiairport.in/
  - SACHET: https://sachet.ndma.gov.in/
  - IMD: https://mausam.imd.gov.in/
  - Incredible India: https://www.incredibleindia.gov.in/en
  - Rajasthan Tourism: https://www.tourism.rajasthan.gov.in/fairs-and-festivals.html
- **Other governments and health:**
  - UK FCDO: https://www.gov.uk/foreign-travel-advice/india
  - CDC: https://wwwnc.cdc.gov/travel/destinations/traveler/none/india
  - TravelHealthPro: https://travelhealthpro.org.uk/country/105/india
- **Apps and sites:**
  - Wanderlog, TripIt, Rome2Rio, Polarsteps and Tripomatic: their own sites and App Store listings
  - ixigo, ConfirmTkt, RailOne, Where is My Train by Google, and redBus: App Store listings
  - Seat61 on India: https://www.seat61.com/India.htm
  - Nomadic Matt and The Points Guy app round-ups
  - Trustpilot pages for MakeMyTrip, Hopper and Booking.com
- **AI and data:**
  - Benchmarks: TravelPlanner (arXiv 2402.01622), LLM plus solver (2404.11891), TREK (2607.26977), Trip+ (2606.21169), UTP-Bench (2609.02421), plan repair (2609.19654)
  - Product news: TechCrunch on Mindtrip, Layla, Airial, KAYAK and Expedia; Google blog posts on AI Mode, Ask Maps and Flights
  - API docs: Open-Meteo, OpenAQ, IMD, Overture, Foursquare OS Places, OpenTripMap, Delhi Open Transit Data, Kochi Metro, the YouTube API, Google Places pricing
  - Legal: the FTC on Hopper (2026); Moffatt v. Air Canada
