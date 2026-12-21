# Payments and backend setup (Razorpay + Supabase)

The site stays on GitHub Pages. Supabase stores orders, reviews and enquiries, and runs three small
server functions that talk to Razorpay. Until `config.js` is filled in, the site keeps working as a
browser-only demo.

## How a payment works

1. The shopper fills in checkout and presses **Pay securely**.
2. `create-order` (Supabase Edge Function) reads the prices from the `products` table, works out the
   total, saves an order with status `created`, and asks Razorpay for a matching order.
   If the total differs from what the shopper saw, it refuses with "Prices have changed".
3. The Razorpay payment window opens on the page (UPI, cards, netbanking, wallets).
4. When it succeeds, `verify-payment` checks Razorpay's signature and marks the order `paid`.
5. Razorpay also calls `razorpay-webhook`, so the order is marked `paid` even if the shopper closes
   the tab first. Failed attempts are marked `failed`.

Secret keys only ever live in Supabase. `config.js` holds public values only.

## Files

| Path | What it is |
|---|---|
| `supabase/migrations/20261221000000_store.sql` | Tables: `products`, `orders`, `order_items`, `reviews`, `enquiries`, plus the `product_ratings` view and access rules |
| `supabase/functions/create-order` | Prices the bag and creates the Razorpay order |
| `supabase/functions/verify-payment` | Checks the payment signature after checkout |
| `supabase/functions/razorpay-webhook` | Razorpay's server-to-server notifications |
| `supabase/config.toml` | Lets shoppers (who aren't signed in) and Razorpay call the functions |
| `config.js` | Supabase URL, publishable key, and `test`/`live` mode; used by both `/` and `/option-2/` |

## One-time setup

1. **Supabase project.** Apply the migration and deploy the three functions, with JWT verification
   turned off, as `config.toml` says.
2. **Razorpay test keys.** Razorpay Dashboard → switch to *Test Mode* → Account & Settings → API Keys →
   generate. Then go to Supabase → Edge Functions → Secrets and add:
   - `RAZORPAY_KEY_ID` = `rzp_test_…`
   - `RAZORPAY_KEY_SECRET` = the secret shown once by Razorpay
   - `ALLOWED_ORIGIN` = `https://<your-github-user>.github.io` (optional, but recommended)
3. **Webhook.** Razorpay → Account & Settings → Webhooks → Add:
   - URL `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`
   - Secret: a long random string; add the same value in Supabase as `RAZORPAY_WEBHOOK_SECRET`
   - Events: `payment.captured`, `order.paid`, `payment.failed`
4. **`config.js`.** Set `supabaseUrl` and `supabaseKey` (Project Settings → API Keys → publishable key).
   Leave `payments: 'test'`.
5. Test using Razorpay's test cards or test UPI ID from their documentation, then check the `orders` table.

## Going live

- Complete Razorpay KYC. Razorpay also requires these pages on the site, which still need writing:
  Privacy Policy, Terms, Refund & Cancellation, Shipping & Delivery, and Contact details.
- Generate **live** keys and replace `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`. Add a live-mode webhook
  (test and live webhooks are separate), and set `payments: 'live'` in `config.js`.

## Day to day

- **Orders:** Supabase → Table Editor → `orders`. Filter by `status = paid`. Line items are in `order_items`.
- **Changing prices:** update both the `products` table and `products.json`. The shop shows `products.json`;
  if the two disagree, checkout stops with "Prices have changed" rather than charging a different amount.
- **Hiding a review:** set `published` to false in the `reviews` table.
- **Enquiries:** the `enquiries` table.

## Not done yet

- No email or SMS is sent to the shopper or to you when an order is paid. An email service such as Resend
  needs adding to the functions.
- No stock levels, delivery cut-off times or serviceable-PIN-code check.
- No refunds from the site. Refund from the Razorpay dashboard.
