# Setting up The Cabin Club (about 10 minutes, all free)

## 1. Supabase (the shared database)
1. Go to https://supabase.com, sign up, and create a **New project** (any name, e.g. `cabin-club`; pick a region near Toronto; save the database password somewhere).
2. Open **SQL Editor > New query**. Paste everything from `supabase/setup.sql`.
   **Edit STEP 1 first**: put your real email as `owner` and your six friends' emails as `member`. Click **Run**.
3. Open **Authentication > Sign In / Providers > Email** and turn **off** "Confirm email". Save.
   (Friends then sign in with email + a password they make, with no confirmation email needed.)
4. Open **Project Settings > API** (or **Data API**). Copy the **Project URL** and the **anon public** key.

## 2. Connect the site
Open `js/config.js` and paste the two values:
```js
window.CABIN_CONFIG = {
  supabaseUrl: 'https://xxxx.supabase.co',
  supabaseAnonKey: 'eyJ...'
};
```
Both are safe to publish. The database rules from step 1 decide who can see anything.

## 3. GitHub Pages
In the GitHub repo: **Settings > Pages > Build and deployment > Deploy from a branch**, choose `main` and `/ (root)`, then Save.
After a minute the site is live at `https://<your-username>.github.io/cabin-club/`.

## 4. Invite the crew
Send everyone the link. First time: tap **"First time? Make a login"**, use the email you listed, make a password,
then pick your critter. To make it an app: iPhone, Safari > Share > **Add to Home Screen**; Android, Chrome menu > **Install app**.

## Good to know
- **Adding someone later:** in Supabase SQL Editor run `insert into public.members(email) values ('new@email.com');`
- **Someone forgot their password:** Supabase > Authentication > Users > find them > delete the user. They can make a new login with the same email (their critter stays, but they pick it again).
- **Settings password** (for Nihith's critter and the Settings link): starts as `password123!`. Change it in Settings after the move, since the starting one is easy to guess.
- **Free plan:** Supabase pauses free projects after a week with no activity. If that happens after the trip, press **Restore** in the Supabase dashboard.
- **Updating the site:** after changing files, bump `VERSION` in `sw.js` so phones pick up the new version.
