# The backend

Ghumo India keeps two kinds of data, and they live in different places.

| Data | Where it lives | Who can see it |
|---|---|---|
| Cities, places, food, seasons, tours | Static files on GitHub Pages (`public/data/`) | Everyone. It is public data, so no server is needed. |
| Your trip, travel style, checklist ticks, saved places | Supabase (Postgres), stage 1 | Only you |
| Your traveller card and trip windows (city and dates only) | Supabase, stage 2 | Other signed-in travellers, and only once you switch "Show me" on |
| Chats and meetups | Supabase, stage 2 | Only the people in that chat |
| Reports | Supabase, stage 2 | Only the moderator (the owner), never the person reported |

## How each request is protected
1. **Sign-in.** You sign in with Google, and Supabase gives the browser a login token (a JWT) that carries your user id.
2. **Each request.** The browser sends the **publishable key**, which is public by design, together with your token.
3. **Row rules.** Before returning or changing any row, Postgres checks that table's **row-level security** rule. In stage 1 the rule is `user_id = auth.uid()`: the row's owner must be the user in the token. Any other row behaves as if it doesn't exist.
4. **Column checks.** Checks on the columns reject bad data, such as wrong types, very long text or an unknown destination.
5. **The secret key** skips these rules. It stays in the Supabase dashboard and is never put in the website or this repository.

## Stages
1. **Accounts and your own data:** `supabase/migrations/20261207120000_accounts.sql`, with the tables `destinations`, `profiles`, `trips`, `preferences` and `saved_places`.
   - The app keeps working without signing in, exactly as today, from this browser's storage.
   - On your first sign-in it uploads what this browser has. After that, each change is saved both locally and online, and the newest change wins.
2. **Travel together for real.**
   - Tables: `plans` (city and dates per stop), conversations and their members, messages (live, through Supabase Realtime), meetup replies, blocks and reports.
   - The database itself enforces the women-only setting, blocking and simple rate limits.
3. **Privacy page and "Delete my account".** Deleting needs the secret key, so it runs as a small Supabase Edge Function on the server, never in the browser.
4. **All of India.** The DuckDB pipeline adds the new destinations to the static files, and `supabase/migrations/20261208120000_more_destinations.sql` adds them to the `destinations` table (115 in all). A database test checks that the table and the app list the same destinations.

## How the app uses it (stage 1)
- **Code:** `src/backend/`. `config.ts` decides whether this build has a backend, `auth.tsx` handles Google sign-in, `sync.tsx` keeps the data in step, and `rows.ts` holds the rules below as plain functions with unit tests.
- **Settings:** the project address and publishable key come from `.env.local` on your PC (git-ignored) or from the CI build:
  `VITE_SUPABASE_URL=https://<ref>.supabase.co` and `VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…`
  - Without them the app works as before, on this browser only.
  - The build then lets the page talk to that one Supabase address, and nothing else new.
- **Sign-in:** the window in `src/components/AuthDialog.tsx` offers Google, or an email and a password, plus sign-up (name, email, password), forgotten password and a new password.
  - Every flow uses PKCE, so the address bar only ever carries a one-time code, never a token.
  - Email links have to be opened in the same browser. Opened anywhere else, the email is still confirmed, and the window asks the traveller to sign in.
- **Which copy wins** (`rows.ts`):
  1. The data in a browser belongs to whoever last signed in there. If someone else signs in, their account's copy loads, and the earlier person's data is never uploaded to them.
  2. A change that hasn't reached your account yet (because you were offline or signed out) is sent when you're back.
  3. The first time you sign in on a browser:
     - Its saved places are added to your account.
     - If it holds a different trip from your account's, Ghumo India asks which one to keep.
  4. Otherwise your account's copy wins, because it may hold changes from another device.

## The AI planner ("Plan it for me")
- **What it does:** a traveller writes a sentence such as "7 days in Goa, budget 30k". The Supabase Edge Function `plan-trip` (`supabase/functions/plan-trip/index.ts`) asks Google's Gemini (`gemini-3.5-flash-lite`, free plan) to turn it into a trip request.
  - The request holds the cities and nights, any start date or month, the budget in rupees, the travellers, style, pace, interests and notes.
  - The answer must fit a JSON schema whose city list contains only Ghumo India's ids.
  - The website checks the answer again (`cleanPlanRequest` in `src/lib/intent.ts`) and builds the normal trip.
  - Code, not the AI, picks the stays, the places in order and the price estimate (`src/lib/costs.ts`), so every price has a source.
- **Who can use it:** signed-in travellers only. Supabase checks the login token before the function runs, and `public.use_ai_quota()` allows each traveller 5 requests a day and everyone 300.
- **The key:** it is a Supabase secret, never in the browser or the repo. The function accepts calls only from the website's addresses.
- **Signed out or offline:** `parseRequest` reads the sentence with simple rules on the device. It understands cities, states, length, budget, travellers, month and a few interests.
- **Privacy:** on the free plan Google may use the requests to improve its products. The box says so, and asks people to leave out personal details.

## Testing the rules
Every rule gets a test, such as "traveller A cannot read traveller B's trip" or "a stop in an unknown city is rejected". The tests run on this PC with PGlite (Postgres in WebAssembly), so they need no Docker, no server and no open port.
