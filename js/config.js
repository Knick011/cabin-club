/* Supabase project URL and public key (Project Settings > API Keys: the "publishable" key, or the legacy "anon public" key).
   Both are safe to publish: the database's own rules decide who can read or write. */
window.CABIN_CONFIG = {
  supabaseUrl: 'https://ndvfqzcmpkmutfkbvzie.supabase.co',
  supabaseAnonKey: 'sb_publishable_uvU4MtVdpmwbWM-dEl7zEw_rHTPDH9N',
  /* Public half of the notification key (the private half lives only in Supabase > Edge Functions > Secrets) */
  vapidPublicKey: 'BN_mWychsv7NacnNIC7fVZij6bmtSQe-I2CvMnVXMOkqzRKT22SeHjox4TsmE7Q3UxvwweqGciXEFqY0Tvs-Ag4'
};
