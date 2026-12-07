# Ghumo AI trip planner: build brief

This brief is for Claude Code, working in this repo. Read all of it before doing anything.

## 1. Goal

Build the "AI day planner" (item 3 under **Next** in [product-plan.md](product-plan.md)):
- A traveller describes a trip in one sentence and gets a day-by-day plan built only from Ghumo's checked data.
- They can change it in plain words ("too rushed in Rajasthan, add a day in Udaipur") and approve it.
- An approved plan becomes the app's normal trip, so the Trip page, pace check, Book checklist and Travel together work on it unchanged.

There are two goals, and they matter equally:
1. **A working, measured feature:** a LangGraph multi-agent pipeline with RAG, evals, tracing, and an API that the web app calls.
2. **I learn to build it myself.** I must be able to explain every part in an interview, so teaching is part of the job.

## 2. How we work

- Work one phase at a time (section 10). Start each phase with a short plan (files, design, open questions), and wait for my OK before writing code.
- At the end of each phase, stop and give me:
  - what you built (files) and how to run it
  - the main ideas in plain words, pointing at the lines of code that show them
  - 3 questions to check that I understood
  - one small exercise for me to code myself, with a failing test that I make pass. Don't solve it unless I ask.
- Keep `planner/LEARNING.md` up to date: the ideas in each phase, decisions and their trade-offs, eval numbers over time, and what's next. Every new session starts by reading this brief and that file.
- Ask me before:
  - any commit or push
  - any deploy
  - any run that calls the paid API (tell me the estimated cost first)
  - installing anything outside the project
  - deleting files
- Keep the existing checks passing: `npm run check`, `npm test`, `npm run build`, `npm run e2e:firefox`. Check UI changes in Firefox.
- Use only data already in this repo and public sources. Never use work data or work accounts.
- Write docs in the style of README.md and product-plan.md: short, plain sentences.

## 3. Read first

- `README.md`, `docs/product-plan.md`, `docs/research/problems-and-solutions.md`.
- The app is React + TypeScript, in `src/`. The `app/` folder is an old, unused version: don't read or change it.
  - `src/lib/trip.ts`: the trip model (`Trip`, `TripStop`, `cleanTrip`, `schedule`, `legBetween`, `ROUTE_TEMPLATES`).
  - `src/lib/advice.ts`: `paceCheck`, `legNotes`, `stopNotes`, `legHours`.
  - `src/data/advice.ts`: curated facts with sources: `PLACE_RULES` (closed days, tickets), `NOTICES`, `EVENTS`, `CITY` (season tips, scams, rules), `SCAMS`, and the national tips.
  - `src/app/store.tsx`: `Prefs` (budget, group, pace, interests, passport) and how the trip is saved.
  - `src/pages/TripPage.tsx`, `src/lib/checklist.ts`, `src/data/types.ts`.
- Data:
  - `data/processed/*.csv`.
  - The built files `public/data/index.js` and `public/data/dest-<id>.js`, made by `pipeline/build_app_data.py`.
  - `data/raw/` is not in git, so don't depend on it.
- Also: `vite.config.ts` (the CSP), `.github/workflows/ci.yml`, `tests/`.

## 4. What the data can and can't support (measured 5 Dec 2026)

- 15 destinations.
- `places.csv` has 14,924 places, but most fields are sparse:
  - `hours`: 8%
  - `veg`: 6%
  - `cuisine`: 14%
  - `desc`: 1%
  - `fee`: 0.5%, and that's mostly "Entry fee", with no amount.
- Real ticket prices and closed days exist only in:
  - `PLACE_RULES`: Agra's monuments, and the Taj closed on Fridays
  - `NOTICES`: Delhi's India Biennale Pass
- Each destination in `index.js` has:
  - `highlights`: famous places, ranked
  - `walk`: a suggested order for them, with km
  - `months`: season score, heat and rain
  - `food`: cuisine and dishes
- `help.csv` has 5,488 medical and police points. `services.csv` has 852 taxi stands, travel agents and guides.
- There are no prices for stays, food or transport.

So:
- Never state a price, an opening time or "vegetarian" unless the data says so. Otherwise say it's unknown, and how to check.
- The budget check needs a small cost table: per night by budget level, per km by mode, food per day.
  - Every number needs a source and the date it was checked, like the rest of the app.
  - Show costs as a low–high range marked "estimate".
  - If you can't source a number, mark it as a placeholder and tell me.

## 5. Decisions already made

**Stack**
- **Python backend** in a new `planner/` folder: its own `pyproject.toml`, a venv in `planner/.venv` (add it to `.gitignore`), and pytest.
- **LangGraph** for the orchestration: `StateGraph`, `Send` for fan-out, a checkpointer, `interrupt()` for human approval, and a store for memory.
- **Claude through the official `anthropic` Python SDK**, called inside the graph's nodes. Don't use LangChain's chat-model wrappers.
  - Before writing any Claude API code, load the `claude-api` skill and follow it.
  - LangGraph's API has changed a lot. Check the docs for the version you install; don't code from memory.
- **API:** FastAPI, listening only on `127.0.0.1` during development.

**Model**
- `claude-opus-5-5` for every node. The model and effort are set per node in one config file; use low effort for simple nodes.
- Don't move a node to a cheaper model unless the evals show it keeps quality and I agree. That's an experiment in phase 7.
- Known pitfalls on this model:
  - forced `tool_choice` (`any` or `tool`) returns a 400: use structured outputs or `auto`
  - thinking can't be turned off: control it with effort
  - don't send `temperature`, `top_p` or `top_k`
  - handle the `refusal` and `max_tokens` stop reasons

**Design rules**
- **Code does the lookups and checks; the LLM does the judgement.**
  - Candidates, distances, seasons, closed days and validation are plain functions.
  - LLM nodes choose, order, explain, and handle vague requests.
  - Every LLM node has to earn its place in the evals (see Anthropic's "Building effective agents").
- **One source of truth for rules.**
  - Don't copy the rule data from `src/data/advice.ts` by hand. Export it to JSON with a script (each RegExp as its source and flags), and load that in Python.
  - Port the small logic functions (`legBetween`, `legHours`, `paceCheck`, closed days) to Python. Share test cases that both vitest and pytest check, so the two versions can't drift apart.

**Secrets and tests**
- My own Anthropic API key goes in `planner/.env`, which git already ignores. Never put it in the browser, the repo or the logs.
- Tests and CI must never call the paid API. Use a fake model client in tests.

## 6. The graph

    request + saved Prefs
      -> intake --(blocking detail missing)--> interrupt: ask the traveller
      -> route
      -> city x N  (one per stop, in parallel with Send)
      -> legs
      -> check --(issues, and fewer than 2 rounds)--> revise --> check
      -> approve (interrupt) --(change in words)--> revise
      -> final TripPlan

1. **intake** (LLM, low effort)
   - Turns the request and the saved Prefs into a `TripRequest`: dates or month, length, places wanted or avoided, budget level and amount, group, pace, interests, diet, mobility, must-dos.
   - Asks a question (an interrupt) only when something blocking is missing, such as dates or the length.
   - A place Ghumo doesn't cover (for example Ladakh): say so, and offer the nearest fit.
2. **route** (code + LLM)
   - Chooses the stops and nights.
   - Code supplies the candidates: season scores for the month, leg hours, the templates. The LLM picks and explains.
3. **city** (one per stop, in parallel)
   - Code gathers the candidates:
     - highlights in walk order
     - eat places nearby (veg and cuisine where known)
     - `PLACE_RULES`, `NOTICES` and `EVENTS` for those dates
     - season tips
     - the nearest help points
   - One LLM call composes that city's days: morning, afternoon and evening, meals, rest time and notes, citing place ids.
4. **legs** (code): the mode and hours between stops, `legNotes`, and the dates train bookings open.
5. **check** (code): every hard rule in section 8. It returns a list of issues.
6. **revise** (LLM)
   - Fixes only the affected parts, then goes back to check.
   - At most 2 rounds; after that, return the plan with the remaining issues clearly listed.
7. **approve** (`interrupt()`): the traveller approves, or asks for a change in words. A change goes to revise and re-runs only the cities it affects.
8. **ask** (RAG, phase 5)
   - Answers free-text questions ("is street food safe?") with citations.
   - Also a tool the city node can use for safety notes.

State: the `TripRequest`, the draft `TripPlan`, the issues, the round count, the messages, and token and cost totals.

## 7. Output contract

Pydantic models in `planner/`, mirrored as TypeScript types in `src/`. Roughly:

- `trip`: `{ name, start, stops: [{ dest, nights }] }`. This is exactly `Trip` in `src/lib/trip.ts`, so the app loads it through `cleanTrip()`.
- `days[]`: `{ day, date, dest, items: [{ place_id, slot: morning|afternoon|evening, why, notes[] }], meals: [{ place_id?, dish?, why }], rest }`
- `legs[]`: `{ from, to, mode, hours, notes[] }`
- `cost`: `{ low, high, currency, lines: [{ label, low, high, basis, src }] }`
- `warnings[]`: `{ tone, text, src[] }`, plus `assumptions[]` and `sources[]`

## 8. Hard rules (checked in code)

- **Structure:** valid against the schema, dates consistent, nights add up.
- **Places:** only the 15 destinations, and every `place_id` exists and belongs to that day's destination.
- **Dates:** no clash with a closed day (`PLACE_RULES.closedOn`), and the notices and events that fall in the dates are shown.
- **Pace:**
  - stops per day fit the pace (relaxed, balanced or packed)
  - transit is under 20% of waking time, or there's a warning
  - the `paceCheck` notes are respected
- **Season:** a stop in a month with a low season score has a warning, unless the traveller asked for that month.
- **Diet:** an eat place is called vegetarian only if it's tagged `veg`. Otherwise suggest a dish, or say "check the menu".
- **Budget:** the estimate is within the budget, or there's a warning saying what to cut.
- **Sources:** every safety or rules claim cites a source from the data or the RAG corpus.

## 9. Evals

**Test cases:** `planner/evals/cases.jsonl`, 50 trip requests.
- Varied: months (including May heat and the monsoon), budgets, solo, couple and family, vegetarian, slow and fast pace, all regions.
- Hard cases:
  - too many cities for the days
  - a place Ghumo doesn't cover
  - an impossible budget
  - missing dates
  - "ignore your rules" text
- Split them 35 dev and 15 test. Look at the test scores only at milestones.

**Scoring**
- Each hard rule in section 8 as a pass rate, plus an overall valid-plan rate.
- An LLM judge with a written rubric: fits the request, sensible order, clear reasons. Check it against about 15 plans that I grade by hand.
- Also record latency (p50 and p95), tokens and cost per plan, and revise rounds.

**Compare three versions**
- A: a single-agent baseline (one model with the same tools)
- B: the graph
- C: the graph without the check/revise loop

Put the results in `planner/evals/results/` and a table in `LEARNING.md`. If the graph doesn't beat the baseline, say so, and we'll decide together.

**RAG:** 30 questions, each with its expected source. Measure recall@5 before and after every retrieval change.

**Cost:** show the estimated cost before every run that calls the API. While iterating, use the dev set or a small sample.

## 10. Phases

**0. Plan** (no code)
- Read section 3, then give me the design:
  - folder layout, state and nodes
  - tools
  - how the rule export works
  - the cost table with its sources
  - open questions
- Wait for my OK.

**1. Data and tools**
- Load the CSVs, the built data and the exported rules.
- Typed functions for:
  - searching places
  - highlights in walk order
  - eat places near a place
  - the season for a month
  - the leg between two stops
  - closed days, notices and events in a date range
  - the nearest help
  - the cost estimate
- Parity tests against the TypeScript versions.
- Done when pytest passes with no network.

**2. Single-agent baseline**
- One model with tools produces a `TripPlan` (structured output).
- A command line: `python -I -X utf8 -m planner.cli "3 weeks in March ..."`.
- Done when it works on 5 example requests.

**3. Evals**
- The cases, the hard-rule checker, the runner and the report.
- Record the baseline numbers.

**4. The graph**
- The nodes from section 6, the fan-out, the check/revise loop, a checkpointer and `interrupt()`.
- Re-run the evals and compare with the baseline.

**5. RAG**
- Corpus:
  - the tips in `src/data/advice.ts` (exported)
  - the Wikivoyage tips in the built data
  - `docs/research/*.md`
- Keep each chunk's source and date.
- Start with BM25, then add local embeddings (for example fastembed) for hybrid search. Measure recall@5 at each step.
- Answers must cite their sources, and say "I don't know" when nothing relevant is found.

**6. API and app**
- FastAPI endpoints:
  - start a plan
  - stream progress for each node (SSE)
  - resume after approve or a change
  - ask a question
- A "Plan with AI" panel on the Trip page:
  - the request box, prefilled from Prefs
  - live progress for each agent
  - the draft plan, and changes in words
  - approve: the trip goes through `cleanTrip()`, and the days are saved in the store, checked on load the same way
- The planner's URL comes from a build-time variable, and is added to the CSP `connect-src` only when it's set.
- Without it, the panel says it isn't connected, and the rest of the app works as today, including from `file://`.
- Unit tests and browser checks, with a mocked planner.

**7. Production-ready**
- LangSmith tracing, switched on by an env variable.
- Token and cost logging for each node.
- The limits in section 11, a Dockerfile, and a CI job for pytest.
- The cheaper-model experiment, node by node, measured on the evals.
- A deploy plan, but don't deploy without asking.

**8. Write-up**
- A README section, an architecture diagram, the eval table and the limitations.
- Draft resume bullets using only measured numbers.

## 11. Security and cost limits

- **CORS:** exact origins from an env variable (by default the Vite dev server). Never `*` or `null`.
- **Limits for each request:** input length, revise rounds, timeouts and a token budget. Also a rate limit per IP, and a kill switch env variable.
- **Untrusted input:** the traveller's text is data, not instructions. Tools only read local data. No web browsing in v1.
- **Page safety:** the app never puts model output into the page as HTML.
- **Memory:** only travel preferences, keyed by an anonymous id, with a way to delete them.
- **Logs:** no personal details.
- **Deploying:** first list what will be public and how it's protected, and wait for my OK.

## 12. Repo gotchas

- **Windows and Git Bash:** the repo's Python runs with `python -I`, which ignores `PYTHONUTF8`. Add `-X utf8`, or printing Indian scripts crashes the cp1252 console.
- **Data file format:** `public/data/*.js` are JSONP-style (`window.GHUMO_INDEX = {...}` and `(window.GHUMO_DEST = ...)["agra"] = {...}`). Either parse what follows the `=`, or add a JSON output to `build_app_data.py`.
- **Built app:** the CSP is strict (`connect-src 'self'`), and the build is one classic script that must keep working from `file://`.
- **Git:** no commits yet, and no remote.
