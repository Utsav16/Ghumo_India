# Going live, and the backend: the owner's steps

Everything here is on free plans. The steps you do in a browser are marked **You**. Never paste these into a chat, a file or the code:
- the Supabase **Secret key** (`sb_secret_…`) or the legacy **service_role** key
- the database password
- the Google **Client secret**

Paste each of them only into the dashboard that asks for it.

## A. The website on GitHub Pages (about 10 minutes)
1. **You:** open <https://github.com/new>, signed in as Utsav16.
   - Repository name: `Ghumo_India` (created: <https://github.com/Utsav16/Ghumo_India>)
   - **Public** (a free account can only publish Pages from a public repository)
   - Leave "Add a README", ".gitignore" and "license" unticked
   - **Create repository**
2. **You:** in the new repository, open **Settings → Pages**. Under "Build and deployment", set **Source: GitHub Actions**.
3. **Claude:** makes the first commit and pushes it to `main`.
   - The first push may open a "Sign in to GitHub" window. Approve it in your browser.
   - GitHub Actions then runs the type check, unit tests, build and browser tests (about 5 minutes) and publishes the site.
4. **You:** watch the **Actions** tab. When the run has a green tick, open <https://utsav16.github.io/Ghumo_India/>.

## B. The Supabase project (about 10 minutes)
1. **You:** open <https://supabase.com>, then **Start your project → Continue with GitHub**.
2. **You:** create an organization: personal, **Free** plan.
3. **You:** create a **New project**:
   - Name: `ghumo`
   - Database password: **Generate a password**, and save it in a password manager. It isn't needed yet.
   - Region: **South Asia (Mumbai)**, the one closest to travellers in India
   - Leave the other options at their defaults, and wait 1–2 minutes for it to be ready.
4. **You:** open **Project Settings → API Keys** (or the **Connect** button) and copy two values:
   - **Project URL**: `https://<ref>.supabase.co`
   - **Publishable key**: it starts with `sb_publishable_`

   Send both to Claude. They are public by design: they ship inside the website, and the database's row-level security decides what they can do.
5. **You:** open **Authentication → URL Configuration**:
   - Site URL: `https://utsav16.github.io/Ghumo_India/`
   - Redirect URLs: add `https://utsav16.github.io/Ghumo_India/**` and `http://localhost:5173/**`
   - **Save**

## C. Sign in with Google (about 15 minutes)
1. **You:** in Supabase, open **Authentication → Sign In / Providers → Google** and copy the **Callback URL** (`https://<ref>.supabase.co/auth/v1/callback`). Keep this tab open.
2. **You:** open <https://console.cloud.google.com> with your personal Google account, never a work account. Create a **New project** called `ghumo` and select it.
3. **You:** open **Google Auth Platform → Get started**:
   - App name: `Ghumo India`
   - Support email: yours
   - Audience: **External**
   - Contact email: yours
   - Agree, then **Create**
4. **You:** open **Data Access → Add or remove scopes** and tick `openid`. Email and profile are already there. Add nothing else, because other scopes need a Google review. **Save**.
5. **You:** open **Audience → Publish app**. Until you do, only test users you list can sign in.
6. **You:** open **Clients → Create client**:
   - Type: **Web application**
   - Name: `Ghumo India web`
   - Authorized JavaScript origins: `https://utsav16.github.io` and `http://localhost:5173`
   - Authorized redirect URIs: the Callback URL from step 1
   - **Create**, then copy the **Client ID** and **Client secret**
7. **You:** back on Supabase's Google page, switch Google sign-in on, paste the Client ID and Client secret, and **Save**.

   Until Google verifies your brand (optional, a few business days), Google's sign-in screen shows the `supabase.co` address instead of "Ghumo India".

## D. Accounts, saved trips, then real travel-together (Claude builds; you test)
1. **Claude:** writes the database tables and their security rules (row-level security) as `supabase/migrations/*.sql`.
   - **You:** open **SQL Editor → New query**, paste the file, and **Run**. It should say "Success".
2. **Claude:** adds sign-in, "save my trip to my account" and sync between devices, and allows the Supabase address in the content security policy. This installs `@supabase/supabase-js`, so Claude asks first.
3. **You:** on the live site, sign in with Google, save a trip, and open it on your phone.
4. **Claude:** builds travel-together for real:
   - public trip cards showing only city, month and style, never a location
   - requests, live chat (Supabase Realtime), and report and block
   - **You:** test it with a second Google account.
5. **Claude:** adds a privacy page and "Delete my account". These must exist before real people sign in.

## E. All of India's places (done 8 December 2026: 115 destinations)
1. **Claude:** picked the 100 cities foreign travellers read about most (Wikivoyage page views over 12 months, `pipeline/pick_cities.py`), and read their places from India's map file on this PC with DuckDB (`pipeline/osm_from_pbf.py`) instead of the busy public Overpass servers.
2. **You:** run the fourth database file, so trips and saved places can use the new cities. In **SQL Editor → New query**, paste the whole of `supabase/migrations/20261208120000_more_destinations.sql` and **Run**. It should say "Success". Running it twice does no harm.
   - Until you do, a signed-in traveller's trip with a new city stays on their device (the account shows "offline"); it saves by itself once the file has run.
3. **Weather:** the free weather service allows about 36 cities a day, so the last ones arrive over about 3 days (`python -I -X utf8 pipeline/fetch_seasons.py`, then rebuild). Until then, those cities just don't show a "best months" chart.

## F. The AI planner ("Plan it for me"), on Gemini's free plan (about 15 minutes)
Signed-out visitors, and anyone when the AI can't be reached, get Ghumo India's built-in rules instead. The site works either way.
1. **You:** run the second database file. In **SQL Editor → New query**, paste the whole of `supabase/migrations/20261207180000_trip_choices_and_ai.sql` and **Run**. It should say "Success".
2. **You:** get a free Gemini API key.
   - Open <https://aistudio.google.com> with your personal Google account and choose **Get API key → Create API key**.
   - Keep the key secret: never paste it into a chat, a file or the code.
3. **You:** create the function. In Supabase, open **Edge Functions → Deploy a new function → Via Editor**.
   - Name it `plan-trip`.
   - Replace the code with the whole of `supabase/functions/plan-trip/index.ts`, then click **Deploy function**.
   - Leave JWT verification on: it makes sure only signed-in travellers can use the function.
4. **You:** in **Edge Functions → Secrets**, add a secret named `GEMINI_API_KEY`, with your key as its value.
5. **Test it:** on the live site, sign in, go to **Plan** and write "7 days in Goa, budget 30k". The answer should start "Planned by the AI planner".

**Limits:**
- Each traveller gets 5 AI plans a day, and everyone together gets 300 (set in the database function `use_ai_quota`).
- To switch the AI off, add the secret `AI_ENABLED` with the value `false`.
- Google may use free-tier requests to improve its products, and the box says so.

## G. Sign up and sign in with email and a password
The **Sign in** window offers Google, or an email and password. **Create an account** asks for your name, email and password.
1. **You:** keep the **Email** provider switched on (**Authentication → Sign In / Providers → Email**), with **Confirm email** on.
   - With it on, nobody can sign up with someone else's email address.
2. **Return address:** **Authentication → URL Configuration** must have:
   - Site URL `https://utsav16.github.io/Ghumo_India/`
   - Redirect URL `https://utsav16.github.io/Ghumo_India/**`

   Otherwise sign-in links and Google send people to `localhost:3000`, Supabase's default.
3. **Emails to real users:** Supabase's built-in email only delivers to your own project team, at 2 an hour. To let anyone sign up with email:
   - add a free email-sending service (for example Brevo or Resend) under **Authentication → Emails → SMTP Settings**
   - until then, new users can sign up with Google
