# Supabase setup — step by step (about 15 minutes)

You do the account steps; nothing here asks you to share passwords or secret keys.

## 1. Create the project
1. Go to https://supabase.com → **Start your project** → sign up (GitHub sign-in or email).
2. **New project** → name `sonora` → choose a strong **database password** and keep it in your password manager (never in the code, never in chat) → region close to your users (e.g. Mumbai / Singapore) → Free plan → **Create**.
3. Wait until the project is ready.

## 2. Run the database setup
1. Left menu → **SQL Editor** → **New query**.
2. Open `supabase/migrations/0001_core_schema.sql` in VS Code, copy everything, paste, click **Run**. Expect "Success. No rows returned".
3. Repeat, in order, for `0002_security_rls.sql`, `0003_storage.sql`, `0004_functions.sql`, `0005_seed_catalogue.sql`.
4. Check: **Table Editor** shows 14 tables; `genres` has 24 rows; **Storage** shows `avatars` and `collection-covers`.

Do **not** run anything from `supabase/tests/` on the real project.

## 3. Authentication settings
Authentication → **Sign In / Providers** → Email: enabled, **Confirm email: ON**.
Authentication → **URL Configuration**:
- Site URL: `http://127.0.0.1:5500` (change to your Vercel URL after deployment)
- Redirect URLs: add `http://127.0.0.1:5500/**` and later `https://YOUR-SITE.vercel.app/**`

Authentication → **Emails** (optional): you can edit the "Confirm signup" and "Reset password" email text to match SONORA.

> Supabase's built-in email sender is meant for testing and only sends a small number of emails per hour. Before public launch, connect your own email service under Authentication → SMTP Settings.

## 4. Connect the website
1. Project Settings → **API**: copy **Project URL** and the **anon / publishable** key.
   (Do NOT copy the `service_role` / secret key.)
2. In the `app` folder, copy `.env.example` to a new file `.env.local` and paste the two values.
3. `npm run dev` → the browser console should no longer say "backend not configured".

## 5. Later (Phase 10)
Add the same two values in Vercel → Project → Settings → Environment Variables.
