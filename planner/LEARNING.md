# Ghumo AI planner: learning log

**Status:** Phase 0 (the plan) is written and waiting for approval. No code yet. Last updated 5 Dec 2026.

**Every session:** read `docs/ai-planner-brief.md` and this file, then continue with the next phase.

---

## Phase 0: the design

### What I read, and what has changed since the brief
- I read everything section 3 of the brief lists.
- **Place counts changed on 5 Dec 2026.** Food data was added: a street-food layer from OpenStreetMap (street food, sweet shops, bakeries, ice cream).
  - `places.csv` now has **19,065 places** (11,804 of them places to eat).
  - Fill rates: hours 8.4%, veg 6.6%, cuisine 16.5%, description 1.7%, fee 0.4%.
  - Fees: 70 places have one: 45 say "Entry fee" (no amount) and 25 "Free entry".
  - New field: `chain` (brand tags).
- **New data the planner can use:**
  - Each destination in `index.js` has `food`: its cuisine (a Wikipedia summary) and 2–7 dishes, each with a meal and, only where the source says so, months or a festival.
  - Each `dest-<id>.js` has `food`:
    - `best`: up to 12 places to eat
    - `wv`: the ones Wikivoyage recommends
    - `day`: breakfast, lunch, a snack and dinner, each near the one before
- **New code the planner can learn from:**
  - `src/lib/tours.ts`: 4 complete tours, and `dayPlans()`, a *rule-based* day-by-day planner.
  - `src/lib/food.ts`: meal times and seasons.
- **`cleanTrip()` accepts the planner's trip as it is.** `{ name, start, stops: [{ dest, nights }] }` works: it adds the stop ids. It keeps at most 20 stops and 0–30 nights per stop, so the checker must enforce those limits too.
- **CSP and CI:** the built app allows `connect-src 'self'` only. CI runs only the Node checks today.

### The big idea, in plain words
- **LangGraph** is a flowchart for programs that use an LLM.
  - **State:** one shared Python object holding everything known so far (the request, the draft plan, the problems found).
  - **Node:** one box in the flowchart. It is a function that reads the state and returns the parts it changed.
  - **Edge:** an arrow to the next box. A *conditional edge* picks the next box from the state, for example "issues found? then revise".
  - **`Send`:** starts several copies of a node at once, one per city.
  - **Reducer:** says how those copies' results are merged back into the state.
  - **Checkpointer:** saves the state after every step, so the graph can stop and carry on later.
  - **`interrupt()`:** stops and waits for the traveller to answer or approve.
- **Code versus model.**
  - Code does what has one right answer: lookups, distances, closed days, checks.
  - The model does what needs judgement: choosing, ordering, explaining, and understanding vague requests.
  - Each model node must prove it helps, in the evals.
- **Structured output.** The model must answer in a JSON shape defined by a Pydantic model. Code then validates the answer before using it.

### Folder layout
```
planner/                      Python project (own pyproject.toml, venv in planner/.venv, pytest)
  LEARNING.md                 this file
  .env.example                names of the settings (the real key goes in planner/.env, which git ignores)
  planner/
    config.py                 model and effort for each node, limits, file paths
    data/
      load.py                 reads public/data/*.js (the text after "="), the CSVs and rules.json
      rules.json              GENERATED from src/data/advice.ts: do not edit
      costs.json              the cost table: every number with its source and date
    tools/                    plain functions, local data only, no model and no network
      places.py  seasons.py  legs.py  rules.py  help.py  cost.py
    models.py                 Pydantic: TripRequest, TripPlan, Day, Item, Meal, Leg, Cost, Warning, Issue
    check.py                  the hard rules (brief section 8), returns a list of issues
    llm.py                    a thin wrapper around the anthropic SDK, plus a fake client for tests
    baseline.py               phase 2: one model with tools
    graph/                    phase 4: state.py, nodes (intake, route, city, legs, check, revise, approve), build.py
    rag/                      phase 5: corpus, BM25, embeddings, ask
    api.py                    phase 6: FastAPI
    cli.py                    python -I -X utf8 -m planner.cli "3 weeks in March ..."
  evals/
    cases.jsonl               50 requests, each marked dev or test
    rubric.md                 how the model judge scores a plan
    run.py  report.py  results/
  tests/                      pytest, with no network and no paid API
scripts/export-rules.mjs      writes planner/planner/data/rules.json from src/data/advice.ts
tests/parity/*.json           cases shared by vitest and pytest
```

### State
| Field | What it holds | How copies are merged |
|---|---|---|
| `request_text`, `prefs` | what the traveller wrote, and their saved preferences | (input) |
| `trip_request` | `TripRequest` from intake | replace |
| `route` | stops and nights, with the reasons | replace |
| `city_days` | each city's days, keyed by stop | merge the dictionaries, one key per city |
| `legs` | journeys between stops | replace |
| `plan` | the draft `TripPlan` | replace |
| `issues` | problems the checker found | replace on each check |
| `round` | revise rounds so far (at most 2) | add |
| `messages` | questions, answers and change requests | append |
| `usage` | tokens and cost, per node | add |

### Nodes
| Node | Code or model | What it does |
|---|---|---|
| intake | model, low effort | Turns the sentence and Prefs into a `TripRequest`. Stops to ask (`interrupt`) only if dates or length are missing. Names places Ghumo doesn't cover and offers the nearest fit. |
| route | code, then model | Code lists the candidates: season score per destination for the month, leg hours between them, and the route templates and tours. The model picks stops and nights and says why. Code checks the ids and that the nights add up. |
| city ×N | code, then model | Runs once per stop, all at the same time (`Send`). Code gathers the highlights in walk order, the day of food and best eats, veg and cuisine where known, the rules, notices and events for those dates, season tips, and the nearest help. One model call writes that city's days, citing place ids. |
| legs | code | Mode and hours between stops, `legNotes`, and the date train bookings open. |
| check | code | Every hard rule; returns issues. |
| revise | model | Fixes only the parts with issues, then goes back to check (at most 2 rounds). |
| approve | `interrupt` | The traveller approves, or asks for a change in words. A change goes to revise and re-runs only the cities it touches. |
| ask | phase 5 | Answers questions with citations (RAG), and gives safety notes to the city node. |

### Tools (phase 1)
| Tool | Returns |
|---|---|
| `search_places(dest, query, cat, limit)` | places with id, name, category, km from the centre, and only the fields that exist |
| `highlights_in_order(dest)` | the famous places in walk order, then the rest by rank |
| `eat_near(lat, lon, km, veg_only, slot)` | places to eat nearby, preferring Wikivoyage picks; "veg" only where tagged |
| `food_day(dest)` and `dishes(dest, month)` | the city's day of food; dishes, with seasons only where sourced |
| `season_for(dest, month)` | score, rating, high and low temperature, rain, worries, and the city's season tips |
| `leg_between(a, b, date)` | mode, km, hours, notes, the date train bookings open |
| `rules_in_range(dest, start, end)` | closed days (for example the Taj on Fridays), notices and events that fall in the dates |
| `pace_check(trip, pace)` | the same notes the Trip page shows |
| `nearest_help(dest, kind)` | hospitals or police near the centre |
| `estimate_cost(trip, level, travellers)` | a low–high range with lines, each with its basis and source |

### The rule export (one source of truth)
- **`npm run export:rules`** runs `scripts/export-rules.mjs`.
  - It uses Vite's build API (already installed) to bundle `src/data/advice.ts` and import it.
  - Each RegExp becomes `{ "source": ..., "flags": ... }`.
  - It writes `planner/planner/data/rules.json`, with the date and a hash of the input file.
- **Python side:** `load.py` turns each pattern back into a Python regex. A test checks that every pattern compiles, and that sample names match the same way in both languages.
- **Drift guard:** a vitest test fails if `rules.json` is older than `advice.ts`, so nobody can change a rule in one place only.
- **Shared parity cases** (`tests/parity/*.json`):
  - They list the inputs and expected outputs for `legBetween`, `legHours`, `paceCheck`, closed days, `daysOf` and `weekday`.
  - Vitest checks the TypeScript functions against them, and pytest checks the Python versions against the same file.

### Cost table (proposed; every number with a source)
All figures are in rupees and shown as an **estimate** range.

| Line | Budget | Mid-range | Comfort | Source |
|---|---|---|---|---|
| Stay, per room per night | ₹300–800 | ₹1,000–4,000 | ₹2,000–5,000 (luxury can be over US$300) | Wikivoyage India, read 5 Dec 2026 |
| Stay, local figures | Delhi budget ₹400–2,500; Rishikesh ₹250–700; a Goa beach hut about ₹800 | | | Wikivoyage Delhi (edited 21 Nov 2026), Rishikesh (24 Nov 2026), India |
| Food, per person per day | ₹350 (2 full meals and fruit) | ₹1,200 | from ₹1,200 (a decent meal costs at least ₹400); **no upper figure: placeholder** | Wikivoyage India |
| Getting around a city, per day | ₹100–200 | about ₹1,800 (taxi and bus) | **placeholder** | Wikivoyage India |
| Train between cities | sleeper to AC3 | AC3 to AC2 | AC2 to AC1 | Seat61 example fares (page of 15 Oct 2026); see below |
| Bus between cities | about ₹2 per km; overnight ₹600–1,000 | | | Wikivoyage India |
| Car with driver | about ₹10 per km, often a minimum of 250 km a day, plus a driver's allowance | | | Wikivoyage Chikmagalur (edited 20 Oct 2026). **Only one source: I'll look for a second in phase 1.** |
| Flights | **not estimated**: I found no public source for typical fares | | | link to a live fare search instead |
| Entry fees | Agra's monuments (official); Delhi's India Biennale Pass, ₹100 a day; others unknown | | | tajmahal.gov.in, ASI order of 2 Dec 2026 |
| e-Visa | depends on nationality: **not estimated** | | | e-Visa site |

**Train fares.** Seat61's fares divided by Ghumo's distance for each route:

| Route (Ghumo km) | Sleeper | AC3 | AC2 | AC1 |
|---|---|---|---|---|
| Delhi–Agra (235 km) | ₹0.74/km | ₹2.36/km | ₹3.23/km | — |
| Delhi–Udaipur (742 km) | ₹0.58/km | ₹1.52/km | ₹2.15/km | ₹3.61/km |
| Delhi–Varanasi (886 km) | ₹0.49/km | ₹1.29/km | ₹1.81/km | ₹3.04/km |
| Delhi–Mumbai (1,518 km) | ₹0.41/km | ₹1.07/km | ₹1.54/km | ₹2.61/km |

- The cost per km falls with distance, so one flat rate would be wrong.
- **Proposal:**
  - Draw a line through those four fares for each class.
  - Read the fare off that line for each journey's distance, and show it ±20%.
  - The ±20% is my assumption, and it will be labelled so.
- **Group size:** stays are per room and food is per person, so the estimate needs the number of travellers (see the open questions).

### Evals (phase 3 onwards)
- **Cases:** 50, as the brief says: 35 dev and 15 test, with the hard cases included.
- **Scores:**
  - a pass rate for each hard rule, and an overall valid-plan rate
  - a model judge with a written rubric, checked against about 15 plans you grade by hand
  - p50 and p95 latency, tokens, cost, and revise rounds
- **Versions compared:** A (one agent), B (the graph), and C (the graph without check and revise).
- **Proposed extra, version 0: the rule-based `dayPlans()` already in the app.** It costs nothing to run, and shows exactly what the model adds.
- **Before any paid run:** I'll give an estimated cost, from the current price list, and wait.

### Limits and security (from the brief, plus my own rules)
- The API key lives only in `planner/.env`. It is never sent to the browser or written to logs. Tests use a fake model client.
- The planner only reads local data, with no web browsing. The traveller's text is treated as data, not instructions. Model output never goes into the page as HTML.
- **Phase 6, the API:**
  - Even a server on `127.0.0.1` opens a port.
  - Before starting it, I'll run my security checklist, say exactly what listens where, and wait for your OK.
  - CORS will allow exact origins only.

### Open questions (please answer before phase 1)
1. **Python packages.** OK to create `planner/.venv` (Python 3.13 is installed) and install from PyPI into it in phase 1? I'll list the packages and versions first.
2. **The rule export.** OK to use Vite's build API (already installed), or would you rather add `tsx` as a dev dependency? I suggest Vite: nothing new to install.
3. **The cost table.**
   - Accept the Wikivoyage bands, the Seat61 train line ±20%, and leaving flights and visa fees out of the total (shown as "not included")?
   - Should I find a second source for car with driver?
4. **Number of travellers.** Prefs has `group` (solo, couple, friends, family) but no head count. Should intake ask for it, or assume 1, 2, 3 and 4?
5. **Budget amount.** Is it in rupees, or in the traveller's own currency? Converting needs a dated exchange-rate snapshot, which I'd add at build time, not at run time.
6. **Version 0 in the evals** (the rule-based `dayPlans()`): yes or no?
7. **The brief's numbers.** Should I update them to today's (19,065 places, and the new food data)?

## Decisions log
| Date | Decision | Why | Trade-off |
|---|---|---|---|
| 5 Dec 2026 | Python planner in `planner/`, LangGraph, the official anthropic SDK, claude-opus-5-5 for every node | the brief | cost per plan is higher until the phase 7 experiment |
| 5 Dec 2026 | rules exported from `advice.ts` to JSON; small logic ported to Python with shared parity cases | one source of truth | a build step to remember (the drift test catches it) |
| 5 Dec 2026 | costs as low–high estimates; unknown parts left out and labelled | the data has no prices for stays, food or transport | wide ranges, but no invented numbers |

## Eval results
None yet. The first numbers come from the phase 2 baseline, scored in phase 3.

## Next
Phase 1, after your OK: data and tools, parity tests, and pytest passing with no network.
