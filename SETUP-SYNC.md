# Setting up cloud sync (shared trips)

This turns Plan My Trip from a per-device app into one where you and another
person edit the **same live trip** from any device. It uses Supabase (free tier).

You only do steps 1–5 once. After that, tell Claude the two keys and it wires up
the login + live-sync UI and verifies it end-to-end.

## 1. Create a Supabase project
- Go to <https://supabase.com> → sign in → **New project**.
- Pick any name (e.g. `plan-my-trip`), set a database password (save it), choose
  a region near you, and create. Wait ~1 minute for it to provision.

## 2. Create the database table
- In the project, open **SQL Editor → New query**.
- Copy the entire contents of [`supabase/schema.sql`](supabase/schema.sql), paste, and click **Run**.
- You should see "Success". This creates the `trips` table with row-level security
  and realtime enabled.

## 3. Make sign-in instant (no email confirmation)
- Go to **Authentication → Sign In / Providers → Email**.
- Ensure **Email** is enabled, and turn **"Confirm email" OFF** so you and your
  partner can sign up with an email + password and are logged in immediately.
- Save.

## 4. Copy your keys
- Go to **Project Settings → API**.
- Copy the **Project URL** (looks like `https://abcd1234.supabase.co`).
- Copy the **anon public** key (a long token). This one is safe to share/expose.

## 5. Add the keys locally
- In the project folder, copy `.env.example` to `.env.local`.
- Paste your values:
  ```
  VITE_SUPABASE_URL=https://abcd1234.supabase.co
  VITE_SUPABASE_ANON_KEY=eyJ...your-anon-key...
  ```
- Restart the dev server (`Ctrl+C`, then `npm run dev`).

> `.env.local` is git-ignored, so your keys are never committed.

## 6. Tell Claude
Paste the **Project URL** and **anon public key** back in chat. Claude will then
build the login screen, the live two-way sync, and the "share with your husband"
button, and test it with you.

## For deploying to Vercel later
Add the same two variables in **Vercel → your project → Settings → Environment
Variables** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), then redeploy.
