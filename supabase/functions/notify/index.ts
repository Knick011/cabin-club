// The Cabin Club notifier (Supabase Edge Function "notify").
// The database pings this with the address of something that was just saved (or a trip reminder).
// It reads that item itself, decides who (if anyone) should hear about it, and sends phone notifications.
// Every notification is sent at most once, and each person's on/off choices are respected.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const APP = "https://knick011.github.io/cabin-club/";
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
function secretKey(): string {
  try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; if (k) return k; } catch { /* use the classic key */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
// Keys are cleaned up (spaces, quotes, "KEY=" prefixes pasted by accident) and checked when a request arrives,
// so a setup mistake shows up as a clear message instead of crashing the function.
const clean = (v?: string) => String(v ?? "").trim().replace(/^[A-Z_]+\s*=\s*/, "").replace(/^["']|["']$/g, "").trim();
let setupError = "";
// deno-lint-ignore no-explicit-any
let db: any = null;
function setup() {
  if (db) return true;
  try {
    const key = secretKey();
    if (!SB_URL || !key) throw new Error("Supabase didn't provide its built-in keys to this function");
    const pub = clean(Deno.env.get("VAPID_PUBLIC_KEY")), priv = clean(Deno.env.get("VAPID_PRIVATE_KEY"));
    if (!pub) throw new Error("The secret VAPID_PUBLIC_KEY is missing (Edge Functions > Secrets)");
    if (!priv) throw new Error("The secret VAPID_PRIVATE_KEY is missing (Edge Functions > Secrets)");
    try { webpush.setVapidDetails(APP, pub, priv); }
    catch (e) { throw new Error("The VAPID keys don't look right: " + (e as Error).message + " (check for missing characters)"); }
    db = createClient(SB_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
    setupError = "";
    return true;
  } catch (e) { setupError = (e as Error).message; console.error("setup:", setupError); return false; }
}

const NAMES: Record<string, string> = { nihith: "Nihith", rana: "Rana", abby: "Abby", aadi: "Aadi", esther: "Esther", tom: "Tom", minh: "Minh" };
const EVERYONE = Object.keys(NAMES);
const nm = (k?: string) => (k && NAMES[k]) || "Someone";
const money = (n: number) => "$" + (Math.round((+n || 0) * 100) / 100).toFixed(2);
const clip = (s: string, n = 120) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

// What each kind of notification is called in the app's settings, and whether it starts switched on.
export const KINDS: Record<string, boolean> = { you: true, plans: true, money: true, carpool: true, reminders: true, chat: false, photos: false, admin: true };

type Sub = { endpoint: string; uid: string; p256dh: string; auth: string; prefs: Record<string, boolean> };
type Note = { title: string; body: string; tab: string; tag: string };

// ---------- who is who ----------
async function people() {
  const [{ data: crew }, { data: admins }] = await Promise.all([
    db.from("docs").select("path,data").eq("coll", "crew"),
    db.from("admins").select("uid"),
  ]);
  const charOf: Record<string, string> = {};
  for (const r of crew ?? []) { const id = r.path.split("/")[1]; if (id !== "owner" && r.data?.char) charOf[id] = r.data.char; }
  for (const a of admins ?? []) charOf[a.uid] = "nihith";
  return charOf;
}

// ---------- only once ----------
async function once(key: string): Promise<boolean> {
  const { data, error } = await db.from("push_log").insert({ key }).select("key");
  return !error && !!data?.length;
}
async function cooled(key: string, minutes: number): Promise<boolean> {
  const { data } = await db.from("push_log").select("at").eq("key", key).maybeSingle();
  if (data && Date.now() - new Date(data.at).getTime() < minutes * 60000) return false;
  await db.from("push_log").upsert({ key, at: new Date().toISOString() });
  return true;
}
const recent = (t: number | string | undefined, mins = 20) => !!t && Date.now() - new Date(t).getTime() < mins * 60000;

// ---------- sending ----------
async function send(to: string[], kind: string, note: Note, opts: { cooldown?: number } = {}) {
  const want = new Set(to.filter(Boolean));
  if (!want.size) return 0;
  const [charOf, { data: subs }] = await Promise.all([people(), db.from("push_subs").select("endpoint,uid,p256dh,auth,prefs")]);
  let sent = 0;
  await Promise.all((subs as Sub[] ?? []).map(async (s) => {
    const who = charOf[s.uid];
    if (!who || !want.has(who)) return;
    const on = s.prefs && typeof s.prefs[kind] === "boolean" ? s.prefs[kind] : KINDS[kind];
    if (!on) return;
    if (opts.cooldown && !(await cooled(`cool:${kind}:${s.endpoint}`, opts.cooldown))) return;
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ ...note, url: APP + "#" + note.tab }), { TTL: 6 * 3600, urgency: kind === "chat" || kind === "photos" ? "low" : "normal", topic: note.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint); // phone unsubscribed
      else console.error("push failed", code, (e as Error).message);
    }
  }));
  return sent;
}
const others = (...skip: (string | undefined)[]) => EVERYONE.filter((k) => !skip.includes(k));
function mentions(text: string): string[] {
  const out: string[] = [];
  for (const [k, n] of Object.entries(NAMES)) if (new RegExp("@" + n + "\\b", "i").test(text ?? "")) out.push(k);
  return out;
}

// ---------- what happened? ----------
export async function handleDoc(path: string) {
  const { data: row } = await db.from("docs").select("path,coll,data,updated_at,updated_by").eq("path", path).maybeSingle();
  if (!row) return "gone";
  const d = row.data ?? {}, id = path.split("/")[1], fresh = recent(row.updated_at) || recent(d.ts) || recent(d.at);
  const born = recent(d.ts) || recent(d.at); // created just now (not an old item that was touched)
  if (!fresh) return "old";

  if (row.coll === "posts") {
    const by = d.by, text = clip(d.text);
    const tagged = mentions(d.text).filter((k) => k !== by);
    if (born && d.kind === "poll" && await once("poll:" + path))
      await send(others(by), "plans", { title: `🗳️ ${nm(by)} started a poll`, body: clip(d.poll?.q) + " Tap to vote.", tab: "chat", tag: "poll-" + id });
    if (born && d.kind === "task" && await once("task:" + path)) {
      const who = d.task?.who;
      if (who && who !== by) await send([who], "you", { title: `🙋 ${nm(by)} needs your help`, body: text, tab: "chat", tag: "task-" + id });
      else if (!who) await send(others(by), "plans", { title: `🙋 ${nm(by)} is asking for a hand`, body: text, tab: "chat", tag: "task-" + id });
    }
    if (born && tagged.length && await once("mention:" + path))
      await send(tagged, "you", { title: `💬 ${nm(by)} mentioned you`, body: text || "📷 Photo", tab: "chat", tag: "mention-" + id });
    if (born && d.kind === "note" && await once("chat:" + path))
      await send(others(by, ...tagged), "chat", { title: `💬 ${nm(by)} in the cabin chat`, body: text || "📷 Shared a photo", tab: "chat", tag: "chat" }, { cooldown: 30 });
    if (d.decided && recent(row.updated_at) && await once("decided:" + path)) {
      let what = text;
      if (d.poll) {
        const counts: Record<string, number> = {};
        for (const v of Object.values(d.votes ?? {}) as unknown[]) for (const o of ([] as string[]).concat(v as string[])) counts[o] = (counts[o] ?? 0) + 1;
        const top = (d.poll.options ?? []).slice().sort((a: { id: string }, b: { id: string }) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0))[0];
        what = clip(d.poll.q) + (top ? " → " + clip(top.text, 60) : "");
      }
      const decider = (await people())[row.updated_by] ?? by;
      await send(others(decider), "plans", { title: "✅ It's decided", body: what, tab: "chat", tag: "decided-" + id });
    }
    for (const [rid, r] of Object.entries(d.replies ?? {}) as [string, { k?: string; text?: string; ts?: number } | null][]) {
      if (!r || !recent(r.ts) || !(await once(`reply:${path}:${rid}`))) continue;
      const rt = mentions(r.text ?? "").filter((k) => k !== r.k);
      if (rt.length) await send(rt, "you", { title: `💬 ${nm(r.k)} mentioned you`, body: clip(r.text), tab: "chat", tag: "mention-" + id });
      if (by && by !== r.k && !rt.includes(by)) await send([by], "you", { title: `↩️ ${nm(r.k)} replied to your post`, body: clip(r.text), tab: "chat", tag: "reply-" + id });
    }
    return "post";
  }

  if (row.coll === "expenses" && born && await once("exp:" + path)) {
    const among: string[] = d.among ?? [], amt = +d.amt || 0;
    const shareOf = (k: string) => d.split === "custom" ? +(d.custom?.[k] ?? 0) : amt / Math.max(1, among.length);
    await Promise.all(among.filter((k) => k !== d.paid).map((k) =>
      send([k], "money", { title: `💸 ${nm(d.paid)} paid ${money(amt)} for ${clip(d.desc, 40) || "the trip"}`, body: `Your share is ${money(shareOf(k))}. It's on the Money page.`, tab: "money", tag: "exp-" + id })));
    return "expense";
  }

  if (row.coll === "settles" && born && await once("settle:" + path)) {
    if (d.to && d.to !== d.by) await send([d.to], "money", { title: `🤝 ${nm(d.from)} sent you ${money(+d.amt)}`, body: "Marked as paid on the Money page. Check it arrived!", tab: "money", tag: "settle-" + id });
    return "settle";
  }

  if (row.coll === "seats" && d.car && born) {
    const { data: car } = await db.from("docs").select("data").eq("path", "cars/" + d.car).maybeSingle();
    const driver = car?.data?.driver;
    if (driver && driver !== id && await once(`seat:${path}:${d.car}:${d.ts ?? ""}`))
      await send([driver], "carpool", { title: `🚗 ${nm(id)} joined your car`, body: "See who's riding with you on the Home page.", tab: "home", tag: "car-" + d.car });
    return "seat";
  }

  if (row.coll === "moves" && d.uid && born && await once(`move:${path}:${d.uid}:${d.at ?? ""}`)) {
    await send(["nihith"], "admin", { title: `🔁 ${nm(id)} wants to move to a new phone`, body: "Only okay it if they told you. Open Settings at the bottom of the page.", tab: "home", tag: "move-" + id });
    return "move";
  }

  if (row.coll === "photos" && born && await once("photo:" + path)) {
    await send(others(d.by), "photos", { title: "📸 New photos on the photo wall", body: `${nm(d.by)} just added one${d.caption ? ': ' + clip(d.caption, 60) : ''}.`, tab: "memories", tag: "photos" }, { cooldown: 120 });
    return "photo";
  }
  return "skip";
}

// ---------- trip reminders (scheduled) ----------
function torontoDay(): string { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date()); }
const WINDOWS: Record<string, [string, string]> = { pack: ["2026-12-16", "2026-12-17"], eve: ["2026-12-17", "2026-12-18"], go: ["2026-12-18", "2026-12-18"], settle: ["2026-12-20", "2026-12-22"] };

export async function handleReminder(which: string) {
  const w = WINDOWS[which], today = torontoDay();
  if (!w || today < w[0] || today > w[1]) return "not today";
  if (!(await once("rem:" + which))) return "already sent";
  if (which === "pack") {
    const { data } = await db.from("docs").select("path,data").eq("coll", "packing");
    const packed = new Set((data ?? []).filter((r) => { const it = Object.values(r.data?.items ?? {}).filter((x: any) => x && x.text) as { done?: boolean }[]; return it.length && it.every((x) => x.done); }).map((r) => r.path.split("/")[1]));
    await send(EVERYONE.filter((k) => !packed.has(k)), "reminders", { title: "🎒 Two sleeps to go!", body: "Tick off your packing list so nothing gets left behind.", tab: "packing", tag: "rem-pack" });
  } else if (which === "eve") {
    await send(EVERYONE, "reminders", { title: "🏡 Cabin weekend tomorrow!", body: "Pack your bag, charge your phone, and check your carpool on the Home page.", tab: "home", tag: "rem-eve" });
  } else if (which === "go") {
    let snow = false;
    try {
      const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=44.366&longitude=-80.728&daily=weather_code,snowfall_sum&timezone=America%2FToronto&forecast_days=1");
      const j = await r.json(); const c = j.daily?.weather_code?.[0] ?? 0; snow = (j.daily?.snowfall_sum?.[0] ?? 0) >= 1 || (c >= 71 && c <= 77) || c === 85 || c === 86;
    } catch { /* no forecast, no problem */ }
    await send(EVERYONE, "reminders", { title: "🚗 Today's the day!", body: snow ? "Snow is expected up at the cabin. Leave a little early and drive safe." : "Drive safe, and see you at the cabin!", tab: "home", tag: "rem-go" });
  } else if (which === "settle") {
    const [{ data: ex }, { data: st }] = await Promise.all([db.from("docs").select("data").eq("coll", "expenses"), db.from("docs").select("data").eq("coll", "settles")]);
    const net: Record<string, number> = Object.fromEntries(EVERYONE.map((k) => [k, 0]));
    for (const { data: e } of ex ?? []) {
      const a = +e.amt || 0, am: string[] = e.among ?? [];
      if (net[e.paid] != null) net[e.paid] += a;
      for (const k of am) if (net[k] != null) net[k] -= e.split === "custom" ? +(e.custom?.[k] ?? 0) : a / Math.max(1, am.length);
    }
    for (const { data: s } of st ?? []) { if (net[s.from] != null) net[s.from] += +s.amt || 0; if (net[s.to] != null) net[s.to] -= +s.amt || 0; }
    await Promise.all(EVERYONE.filter((k) => Math.abs(net[k]) >= 1).map((k) =>
      send([k], "reminders", net[k] < 0
        ? { title: "💸 Time to settle up", body: `You owe about ${money(-net[k])}. The Money page shows who to send it to.`, tab: "money", tag: "rem-settle" }
        : { title: "💸 Time to settle up", body: `You're owed about ${money(net[k])}. Friends will see who to send it to.`, tab: "money", tag: "rem-settle" })));
  }
  return "sent " + which;
}

// ---------- checks you can run from the app ----------
async function health() {
  const pub = clean(Deno.env.get("VAPID_PUBLIC_KEY"));
  if (!setup()) return { version: 3, ready: false, problem: setupError };
  const { count, error } = await db.from("push_subs").select("endpoint", { count: "exact", head: true });
  const { error: e2 } = await db.from("push_log").select("key").limit(1);
  return { version: 3, ready: !error && !e2, publicKeyStart: pub.slice(0, 10), database: error ? "can't read push_subs: " + error.message + " (did 04-notifications.sql run?)" : "ok", phones: count ?? 0 };
}
// "Send me a test": only reaches the phone that asked (it has to know its own private address), at most once a minute
async function testPush(endpoint: string) {
  const { data: s } = await db.from("push_subs").select("endpoint,p256dh,auth").eq("endpoint", endpoint).maybeSingle();
  if (!s) return "unknown phone";
  if (!(await cooled("test:" + endpoint, 1))) return "wait a minute";
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
      JSON.stringify({ title: "🔔 Test from the cabin", body: "Notifications reach this phone. You're all set!", url: APP + "#home", tag: "test" }), { TTL: 600 });
    return "sent";
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
    return "push service said " + (code ?? (e as Error).message);
  }
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return new Response("ok", { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    let out: unknown = "nothing";
    if (body.health) out = await health();
    else if (!setup()) return Response.json({ ok: false, problem: setupError }, { status: 500, headers: CORS });
    else if (typeof body.test === "string" && body.test.startsWith("https://")) out = await testPush(body.test);
    else if (typeof body.reminder === "string") out = await handleReminder(body.reminder);
    else if (typeof body.path === "string" && /^[a-z]+\/[A-Za-z0-9_-]{1,80}$/.test(body.path)) out = await handleDoc(body.path);
    return Response.json({ ok: true, out }, { headers: CORS });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false }, { status: 500, headers: CORS });
  }
});
