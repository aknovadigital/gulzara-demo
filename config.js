// Backend settings for the shop. Shared by / and /option-2/.
// Leave supabaseUrl empty to keep the site as a browser-only demo (no orders, no payments).
// These values are public by design: the publishable key only allows what the database's
// row level security permits. Never put a Razorpay secret or Supabase service key here.
window.GULZARA_CONFIG = {
  supabaseUrl: '',   // e.g. https://abcdefgh.supabase.co
  supabaseKey: '',   // Supabase → Project Settings → API Keys → publishable key (sb_publishable_…)
  payments: 'test'   // 'test' while using rzp_test_ keys; switch to 'live' with live keys
}
