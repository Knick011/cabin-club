# Turning on phone notifications (one-time, about 5 minutes)

The app side is already live. These steps switch on the sending side in Supabase.

## 1. Run the database part
Supabase → **SQL Editor** → **New query** → paste all of `supabase/04-notifications.sql` → **Run**.

The result at the bottom should say `reminders_scheduled = 4` and `notifications_ready = true`.
If `reminders_scheduled` is 0: go to **Integrations → Cron** (or **Database → Extensions**, search `pg_cron`), switch it on, and run the same SQL again.

## 2. Add the notifier function
Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**.
- Name it exactly: `notify`
- Replace the sample code with all of `supabase/functions/notify/index.ts`
- Click **Deploy**

## 3. Let the database call it
Open the `notify` function → **Details** (or **Settings**) → switch **off** "Enforce JWT verification" (Verify JWT) → **Save**.
(The function only accepts an item's address and reads the item itself, and never sends the same thing twice, so this is safe.)

## 4. Add the two notification keys
Supabase → **Edge Functions** → **Secrets** → add:
- `VAPID_PUBLIC_KEY`: the public key (also in `js/config.js`)
- `VAPID_PRIVATE_KEY`: the private key Claude gave you in chat (keep it private; never put it in the repo)

Click **Save**. No redeploy needed.

## 5. Try it
1. On your phone, open the cabin (on iPhone: from the Home Screen app), tap **Turn on notifications**.
2. Ask a friend who has turned them on too to start a poll in the chat. You should get "🗳️ … started a poll" within a few seconds.
3. Something not arriving? Supabase → Edge Functions → `notify` → **Logs** shows what it did.

## What sends a notification
| On by default | Who gets it |
|---|---|
| Someone @mentions you, replies to your post, or asks you for help | Just you |
| New poll, open help request, something marked decided | Everyone except who did it |
| A shared expense you're in | Each person in it (with their share), not the payer |
| Someone marks money as sent to you | Just you |
| Someone joins the car you're driving | The driver |
| Trip reminders: Dec 16 7pm packing (only if not packed), Dec 17 7pm night before, Dec 18 9am leaving day (snow warning if needed), Dec 20 6pm settle up (only if you owe or are owed) | Everyone it applies to |
| Critter move request | Nihith |

**Off by default** (each person can switch on under 🔔 Notifications): every chat message (max one per 30 min), new photos (max one per 2 hours).
