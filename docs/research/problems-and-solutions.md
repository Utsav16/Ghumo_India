# Problems travellers face, and what Ghumo does about each (5 Dec 2026)

This maps every problem and warning in [feature-ideas.md](feature-ideas.md) to the solution built for it, and says where it is in the app.

**How the facts were checked**
- **Opened today:**
  - official pages: the e-Visa portal; the ASI order of 2 Dec 2026 (PDF); the Taj Mahal site
  - GOV.UK travel advice (entry requirements, safety and security)
  - WHO (rabies); Seat61 (15 Oct 2026); Wikivoyage India
  - timeanddate.com (2027 holidays, provisional); Rajasthan Tourism (festivals)
- **City facts:** the Wikivoyage articles stored in `data/raw/wikivoyage/`, each with its edit date.
- **All in one file:** `src/data/advice.ts` holds every fact with its source and date.
- **The order of the journey:** the steps follow the order things have to happen.
  1. Check you can go.
  2. Choose where and when.
  3. Build the route.
  4. Book flights, then the e-Visa (it asks for your arrival), then stays, then trains (bookings open 60 days ahead).
  5. Get ready.
  6. Companions (optional).
  7. The two arrival forms (in the last 72 and 24 hours), then the airport.
  8. Travel safely.

## Rules that changed

| Problem | Solution | Where |
|---|---|---|
| Air Suvidha health declaration is now mandatory (up to 24 h before arrival) | Step on the Arrive page with the day it falls on; checklist item that opens the day before; official site only | Arrive, Get ready (3), Book |
| ASI tickets suspended at 11 Delhi monuments, 4 Dec 2026 – 21 Mar 2027 (India Biennale Pass only) | Notice that applies only between those dates: on each of the 11 monuments, on Delhi's page, and on the Delhi stop of a trip with those dates | Place details, Delhi guide, Trip, Book |
| Online Tatkal train tickets need Aadhaar | Train guide for foreign visitors: Foreign Tourist quota, International Tourist Bureaus, foreign cards, the IRCTC sign-up fee | Get ready (4), Book (train legs) |
| Taj Mahal closed on Fridays | "Closed every Friday" on the place; a warning on an Agra stop that includes a Friday, or an alert if Friday is the only day | Place details, Trip, Book |
| Visa on arrival only for some nationalities; Pakistani-origin rule | Entry check by passport; choosing one also ticks the checklist item | Get ready (1) |
| Customs: cash over US$5,000; rupees; vapes; satellite phones and GPS | Customs step on arrival, plus the laws card | Arrive, Get ready (3, 8) |

## Problems travellers report

| # | Problem | Solution | Where |
|---|---|---|---|
| 39 | Touts with fake "official" help | 13 scam cards ("they say / you do"): the city's own on its page, all of them on Safety, airport ones on Arrive. Real offices named: 88 Janpath; the tourist bureau above platform 1 | City guide, Safety, Arrive |
| 40 | Late-night arrival, fake prepaid desks | Steps from the plane to the hotel: prepaid counter, app-cab pickup, metro, hotel driver showing ID, a code word. Night-arrival tips. Airport notes for Delhi, Goa, Kochi and Udaipur | Arrive, City guide |
| 41 | Harassment of women | Women's tips (avoid isolated places including beaches; women-only metro coach in Delhi and ladies' compartments in Mumbai); "Get home safely" (share where I am; ride log) | Get ready (11), Safety, City guide |
| 42 | Stomach upsets | Water and food rules, when to see a doctor, nearest hospitals | Get ready (7), Safety |
| 43 | Unfair fares, apps missing | Overcharging above the meter is illegal; prepaid booths; agree the fare first; all-in price for a day car; Uber and Ola banned in Goa (Goa Miles instead); Mumbai meter | City guide, Get ready (10), Place "Show the driver" |
| 44 | Gem and commission scams | Shopping tips: the 50% commission, settle near 40% of the first quote, the gem "business" scam, the Rajasthali fixed-price emporium, fake antiques | City guide, Safety scams |
| 45 | Too many cities, tiring transfers | Pace check: nights per city against your chosen pace, one-night stops, share of time in transit, rest days | Trip |
| 46 | Road danger | Each journey: daylight for drives of 5 h or more, avoid night and fog, train safer than bus | Trip (legs), Book (legs), Get ready (10) |
| 47 | Theft and drugging on night trains | Long-train note on the journey; overnight checklist (lock the bag, no food from strangers, railway helpline 139) | Trip (legs), Safety |
| 48 | Seasonal closures | Notes by month for each city: Goa beach huts and diving, Hampi ferries, Mumbai floods, Kochi floods, Coorg leeches, Delhi smog, Agra and Delhi fog, Rishikesh rafting. Shown for the trip's month and the current month | Trip (stops), City guide |
| 49 | Surprises at monument gates | Ticket table for foreign and Indian visitors (Agra's monuments, from the official site), opening hours, items not allowed; combined tickets for Jaipur and Hampi; official sites only | Place details, City guide |
| 50 | Temple rules | Visiting rules on every place of worship (shoes, covering up, head cover in gurdwaras, mosques and dargahs, Hindus-only temples in Varanasi, photos); no phones or bags at Kashi Vishwanath | Place details, City guide |
| 51 | Scams at spiritual sites, yoga schools | Cremation "wood money" and bhang warnings for Varanasi; Yoga Alliance is a private registry, so try a class first | City guide |
| 52 | Hospital bills, insurance, police reports | Claim kit, lost-passport steps, the police report (FIR) | Safety |
| 53 | Dog bites, monkeys | WHO steps (wash for 15 minutes, vaccine within 24 h, even for a scratch); monkey notes for Hampi and Rishikesh | Safety, City guide |
| 54 | Local laws | Cannabis, drinking age 21 in most states, dry days, vapes, satellite phones, drones at the Taj; Rishikesh meat and alcohol ban; Gokarna cannabis means jail | Get ready (8), City guide |
| 55 | Drownings | Strong currents and no lifeguards; Goa's swimming season (Nov–early May); Mumbai and Gokarna warnings; life jackets on boats | Safety, City guide |
| 56 | Noisy areas, power cuts | General tip: a 24-hour desk, power backup, recent reviews. *A neighbourhood guide needs checked data first.* | Get ready (12) |
| 57 | Wrong airport, fog | Goa's two airports on flights there; fog notes on northern journeys in Dec–Jan | Trip (legs), City guide |
| 58 | LGBTQ+ uncertainty | GOV.UK facts (legal; no same-sex marriage; harassment risk outside big cities) | Get ready (11), Safety |
| 59 | Accessibility | General tip (long walks and steps; ask about wheelchairs). *Access profiles for each place need checked data.* | Get ready (12) |
| 60 | Toilets | Tip (carry tissues; malls, cafés, hotels and monuments). *A toilet map layer needs a new OpenStreetMap download.* | Get ready (12) |
| 61 | Tipping | Little or no tipping traditionally; meter rule | Get ready (5) |
| 62 | Selfie requests | It's fine to say no, with a smile | Get ready (9) |
| — | Language barrier | "Show the driver" card: the place's name in the local script, the city, and "open in maps" | Place details |
| — | Money, cash machines, UPI | Two cards; ₹10,000 per withdrawal; refuse "pay in your currency"; UPI is hard to set up without an Indian bank account or number | Get ready (5), Arrive |
| — | SIM and the Indian-number trap | Operator store with passport and visa, or an eSIM; Wi-Fi codes go to Indian numbers | Get ready (6), Arrive |
| — | Festivals, holidays, strikes | Festivals and holidays on the trip's dates (2026–27, Eid marked "date not final"); Kochi hartals | Trip (stops), Book (plan items), City guide |
| — | What to do next | The checklist's "Do next" list; each step on Start here shows its dates | Book, Start here |

## Not built yet, and why
- **Fair-fare calculator with numbers.** The official city fare notices could not be found, so Ghumo gives rules, not amounts.
- **ATM, toilet and pharmacy map layers.** These need a new OpenStreetMap download.
- **Neighbourhood guides and access profiles for each place.** The only sources found are blogs, often from a single author or years old.
- **Live location for a set time, and SOS to contacts.** These need the server.
- **"What did you pay?" fare reports from travellers.** These need the server and moderation.
- **Current UPI One World, SIM and eSIM details.** The official pages could not be read; Ghumo says so instead of guessing.
