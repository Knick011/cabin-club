# Setting up The Cabin Club (about 5 minutes, all free)

Friends just open the link and tap who they are. No logins, no emails, no passwords.
Each phone is remembered automatically, and a critter is locked to the phone that picked it.
Only Nihith's critter (and the Settings link) needs a password, checked on the server.

## 1. Supabase
1. **Authentication > Sign In / Providers**: turn ON **Allow anonymous sign-ins**, then Save.
2. **SQL Editor > New query**: paste everything from `supabase/setup.sql` and click **Run**.
   (Safe to run again any time. It never wipes anything.)
3. **Project Settings > API** (or **Data API**): copy the **Project URL** and the **anon public** key.

## 2. Connect the site
Put the two values into `js/config.js`. Both are safe to publish.

## 3. GitHub Pages
Repo **Settings > Pages > Deploy from a branch > main > / (root) > Save**.
Live at `https://knick011.github.io/cabin-club/` a minute later.

## Good to know
- **Anyone with the link can get in**, so share it only with the crew.
- **Settings password** starts as `password123!`. Pick Nihith, enter it, then change it in Settings (bottom of the page).
- **New phone / home-screen app:** in your own field guide tap **"Use me on another phone"** and open that link on the new phone.
  (On iPhone, the home-screen app counts as a separate phone from Safari, so move your critter into the app this way.)
- **Nihith on other devices:** tap Nihith and enter the password on any phone or computer. Log out from Settings or Nihith's card.
- **Picked the wrong critter, or lost your phone?** Nihith opens that critter's field guide and taps **Release this critter**, then you pick again.
- **Free plan:** Supabase pauses free projects after a week with no activity; press **Restore** in the dashboard if that happens after the trip.
- **Updating the site:** bump `VERSION` in `sw.js` so phones pick up changes.
