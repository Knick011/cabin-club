# Setting up The Cabin Club (about 10 minutes, all free)

## 1. Supabase (the shared database)
1. Go to https://supabase.com, sign up, and create a **New project** (any name, e.g. `cabin-club`; pick a region near Toronto; save the database password somewhere).
2. Open **SQL Editor > New query**. Paste everything from `supabase/setup.sql`.
   **Edit STEP 1 first**: put your own email as `owner`. Click **Run**.
3. New query again: paste `supabase/02-cabin-code.sql`, change `YOUR-CABIN-CODE` to a secret code, click **Run**.
   Friends join with that code, so their emails are never needed.
4. Open **Authentication > Sign In / Providers > Email** and turn **off** "Confirm email". Save.
   (Friends make a login with just a name + password, so no emails are sent.)
5. Open **Project Settings > API** (or **Data API**). Copy the **Project URL** and the **anon public** key.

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
Send everyone the link and the cabin code. First time: tap **"First time? Make a login"**, type a name
(e.g. `abby`), make a password, enter the cabin code, then pick your critter. To make it an app: iPhone, Safari > Share > **Add to Home Screen**; Android, Chrome menu > **Install app**.

## Good to know
- **Adding someone later:** just give them the link and the cabin code.
- **Changing the cabin code:** run `02-cabin-code.sql` again with a new code. People already inside stay inside.
- **Someone forgot their password:** Supabase > Authentication > Users > find `name.cabin@example.com` > delete. They make a new login with the same name, then you release their old critter in Settings.
- **Settings password** (for Nihith's critter and the Settings link): starts as `password123!`. Change it in Settings after the move, since the starting one is easy to guess.
- **Free plan:** Supabase pauses free projects after a week with no activity. If that happens after the trip, press **Restore** in the Supabase dashboard.
- **Updating the site:** after changing files, bump `VERSION` in `sw.js` so phones pick up the new version.
