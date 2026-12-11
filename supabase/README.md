# Katha Cards — accounts backend (Supabase + Stripe)

Optional. Turns the static app into an accounts product: **Sign up and Sign in**
(email and password, with an emailed link as the way back in), **cross-device
progress sync** and — once server checkout is switched on — **server-verified
Premium** and **content-protected premium questions** (optional). The app runs
fine without this — it only switches into "accounts mode" when
`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set at build time.

## What changes for players when it is on

- **Sign up and Sign in** appear in the profile menu (top right) and in the
  Premium window. An account is optional: it saves the player's progress, so
  it follows them to another device.
- **Free play is capped** at 10 rounds a day (`FREE_DAILY_DRAWS`; the daily
  challenge does not count). Without accounts there is no cap.
- **Pay now** works in one of two ways, chosen by `VITE_SERVER_CHECKOUT`:

  | | unset (the default) | `true` |
  |---|---|---|
  | Payment page | the Stripe Payment Link in `src/lib/premium.js` | a Stripe Checkout Session made by `create-checkout` |
  | Account needed to pay | no | yes — the app asks the player to sign up or sign in first |
  | Premium unlocks | on the device that comes back from the payment, as without accounts | for the account, once the Stripe webhook confirms it; it follows the player to any device |
  | Needs step 3 below | no | yes |

  **Unset:** a payment made while signed in carries the player's account id as
  its *client reference ID* in Stripe (a signed-out buyer's carries the device's
  id), so a payment can be matched to an account afterwards — see *Granting
  Premium by hand*. Unlocks from before accounts were switched on keep working.

  **`true`:** Premium belongs to the account, not the browser. Earlier unlocks do
  not carry over: Premium that a browser got from the Payment Link or from the
  old test mode is ignored — handle those buyers by hand (same section). Switch
  it on only after a test payment has unlocked Premium through the webhook;
  until the webhook works, a player would pay and stay locked.

## Pieces

| Where | What |
|-------|------|
| `migrations/20261210064354_init.sql` | tables, grants and RLS (`entitlements`, `progress`, `premium_questions`, `webhook_events`) + `is_premium()` |
| `functions/create-checkout` | signed-in player → Stripe Checkout Session with their user id in metadata |
| `functions/stripe-webhook` | verifies Stripe's signature → writes the entitlement (secret key) |
| `functions/_shared` | CORS, Supabase key lookup, a small Stripe REST helper |
| `config.toml` | turns the platform's JWT check off for the webhook only |
| `../scripts/seed-premium-questions.mjs` | optional: loads medium/hard questions into the protected table |

## Setup

Commands use the Supabase CLI through `npx`, so nothing is installed globally.
The same steps can be done in the Supabase dashboard (SQL editor, Edge
Functions, Secrets).

### 1. Project and schema

Create a project at supabase.com, then from the repository root:

```bash
npx supabase login
npx supabase link --project-ref <your-ref>
npx supabase db push            # applies the file in migrations/
```

(Or paste `migrations/20261210064354_init.sql` into the SQL editor. It is safe
to run twice.) The file is named after the version the live project recorded
when it was applied, so `db push` sees that project as already up to date.

### 2. Sign-in settings (Authentication)

- **URL configuration** — Site URL `https://somanath73.github.io/katha-cards/`,
  and the same address under Redirect URLs. Add `http://localhost:5180/` there
  too if you want to sign in from a local build.
- **Email provider** — on by default. Players sign up and sign in with email and
  a password; a player who forgot the password asks for an emailed sign-in link
  and sets a new password from the profile menu.
- **Confirm email** (Authentication → Sign In / Providers → Email) decides what
  happens right after "Sign up":
  - *on* (the default) — the new player is sent an email and has to open its
    link before the account works. This needs working email (next point).
  - *off* — the account works at once and nothing is sent. The simplest way to
    launch. Addresses are then not checked, so a player who mistyped theirs
    cannot get a sign-in link later.
- **Minimum password length** (same page) — the app asks for 8 characters; set
  the project to 8 too, so the two agree.
- **Sending email** — Supabase's built-in sender only delivers to the project's
  own team members and is limited to a couple of messages an hour. It is enough
  to try things yourself. With *Confirm email* on, a sign-up from any other
  address fails ("We could not send an email to that address") until you set up
  **custom SMTP** (Authentication → Emails) with any email service. Turn link
  tracking off in that service: rewritten links stop working. The forgotten-
  password link needs working email whichever way *Confirm email* is set.
- **Email wording** — two templates are in play: *Confirm sign up* (a new
  account, and a link asked for by an address that was never confirmed) and
  *Magic link* (the forgotten-password link). Reword both so they read as Katha
  Cards emails, and keep `{{ .ConfirmationURL }}` in each. Try one new address
  end to end before launch.

An emailed link signs the player in **in the browser that opens it**, works once
and lasts an hour; one can be requested per address per minute. Some mail services
open links to scan them, which uses the link up — the player then lands on
"That sign-in link has expired or was already used". If that turns out to be
common, the cure is to email a 6-digit code instead (`{{ .Token }}`); the app
would need a small code box for it.

### 3. Stripe (for server checkout)

Not needed while `VITE_SERVER_CHECKOUT` is unset: "Pay now" then opens the
Payment Link and nothing in this step is used. Do this step, test it (see
*Trying it before it is live*), and only then set that variable in step 4.

Create a Product with a recurring **$1/month** Price (`price_…`), in the same
Stripe account and mode (test or live) as the secret key you use. Set the
function secrets — type these yourself; never commit them:

```bash
npx supabase secrets set STRIPE_SECRET_KEY=sk_... STRIPE_PRICE_ID=price_...
npx supabase functions deploy      # create-checkout and stripe-webhook
```

In Stripe → Developers → Webhooks, add the endpoint
`https://<your-ref>.supabase.co/functions/v1/stripe-webhook` with the events
`checkout.session.completed`, `customer.subscription.created`,
`customer.subscription.updated` and `customer.subscription.deleted`. Copy its
signing secret (`whsec_…`) into the project:

```bash
npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
```

Optional secrets:

| Secret | Default | Use |
|--------|---------|-----|
| `ALLOWED_ORIGIN` | `https://somanath73.github.io` | Origins allowed to start a checkout, comma-separated. Add `http://localhost:5180` to test a local build. |
| `SITE_URL` | first allowed origin + `/katha-cards/` | Where Stripe returns the buyer when the app sends no URL of its own. |
| `STRIPE_MANAGED_PAYMENTS` | off | `true` sells through Stripe Managed Payments ("Sold through Link"): Stripe is the seller on record and handles sales tax. It must be activated in the Stripe Dashboard first, and the product needs an eligible tax code. Promotion codes are not offered in this mode. |

The functions read the project's own keys from the environment Supabase
provides (`SUPABASE_PUBLISHABLE_KEYS` / `SUPABASE_SECRET_KEYS`, falling back to
the legacy `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`); nothing to set.

### 4. Turn it on in the app

The two values are public (they ship in the browser bundle). Find them under
Project Settings → API keys.

- **Live site** — add them as GitHub repository *variables* (Settings → Secrets
  and variables → Actions → Variables), then re-run the deploy workflow:

  ```bash
  gh variable set VITE_SUPABASE_URL --body "https://<your-ref>.supabase.co"
  gh variable set VITE_SUPABASE_PUBLISHABLE_KEY --body "sb_publishable_..."
  ```

- **Local** — copy `.env.example` to `.env.local` and fill them in.

Delete the variables (or leave them empty) to go back to the static mode.

Later, when step 3 is done and a test payment has unlocked Premium, send
payments through the server with a third variable (and re-run the deploy):

```bash
gh variable set VITE_SERVER_CHECKOUT --body "true"
```

### 5. Optional: protect the premium questions

Only with `VITE_SERVER_CHECKOUT=true`. While payments go through the Payment
Link, Premium is a device unlock the server knows nothing about, and those
players would lose the medium and hard questions.

```bash
SUPABASE_URL=https://<your-ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_... \
  node scripts/seed-premium-questions.mjs --strip-public
```

This uploads medium/hard questions to the RLS-protected table **and** removes
them from the public JSON, so free browsers only ever receive easy questions.
Skip it and the app keeps working: every question stays in the public files and
Premium is gated in the app only. Without `--strip-public` the upload alone
changes nothing for players (duplicates are ignored).

## Trying it before it is live

Use Stripe **test mode** keys and price for the secrets above, add
`http://localhost:5180` to `ALLOWED_ORIGIN`, put the project values in
`.env.local` together with `VITE_SERVER_CHECKOUT=true`, and run `npm run dev`.
Sign up with your own email (a project team member), then pay with one of
Stripe's published test cards. Back in the app
you should see "Confirming your payment…" and, a few seconds later, "Premium
unlocked".

If it stays on **Confirming your payment**, Stripe's message is not reaching
the project: look at the endpoint's recent deliveries in Stripe → Developers →
Webhooks, and at the `stripe-webhook` logs in Supabase. (The app keeps that
screen up for 30 minutes after a payment instead of offering the pay button
again.) Check a cancellation the same way: cancel the test subscription in
Stripe, reload the app, and Premium should be off.

## Granting Premium by hand

For a buyer who paid through the Payment Link, or outside the app, once they
have an account (SQL editor). Premium granted this way follows the account in
both payment modes.

To find the account behind a Payment Link payment, open the payment in Stripe
and look at its checkout session's *Client reference ID*: for a buyer who was
signed in it is their user id (Authentication → Users in Supabase) — use
`where id = '<that id>'` in place of the email below. For a buyer who was not
signed in it is a device id, and the email on the payment is the way to find
them.

```sql
insert into public.entitlements (user_id, is_premium, status, current_period_end)
select id, true, 'manual', now() + interval '1 month'
from auth.users where email = 'buyer@example.com'
on conflict (user_id) do update
  set is_premium = true, status = 'manual', current_period_end = excluded.current_period_end;
```

Leave `current_period_end` null for Premium with no end date.

## Good to know

- **Free-plan projects pause after a week without activity.** While paused,
  nobody can sign in, and Stripe's webhook calls fail (Stripe retries for a few
  days). Open the dashboard and restore the project, or move to a paid plan.
- **Renewals** arrive by webhook just after a period ends; the app and
  `is_premium()` allow two days of grace so a paying player is never cut off in
  between.
- **Cancelling** happens on Stripe's side — the app has no cancel button. Give
  players a way in (Stripe's customer portal link, or the links in Stripe's own
  receipts) or cancel for them in the Dashboard. When Stripe reports that the
  subscription has ended, the webhook switches Premium off.
- **Offline** — the app remembers the server's last answer for the signed-in
  account, so Premium keeps working without a connection until the paid period
  runs out.
- **Why the daily limit is client-side** — free content (easy questions) is
  public static JSON, so a server can't truly ration it; the limit is a friendly
  nudge (`Continue free tomorrow`). The protected content (medium/hard, when
  seeded with `--strip-public`) is genuinely server-gated by RLS.

## Security notes

- Passwords go straight to Supabase Auth, which stores only a hash; the app
  keeps none. The sign-up form tells a player when their address already has an
  account and points them at "Sign in" — friendlier, and it does mean the form
  shows whether an address is registered.
- While payments go through the Payment Link, Premium is unlocked on the device
  by the return from the payment — the same honour system as without accounts.
  Server checkout is the mode in which Premium is verified.
- RLS: users read only their own `entitlements`/`progress`; `premium_questions`
  rows are visible only to a premium account (`is_premium(auth.uid())`).
  Signed-out visitors are granted nothing.
- Entitlement is written **only** by the webhook (secret key) — never the client.
- The webhook trusts only the `user_id` that `create-checkout` put in Stripe
  metadata, re-reads the subscription from Stripe, and ignores repeated events.
- `create-checkout` only returns buyers to an allowed origin.
- Never expose the Supabase secret key or `STRIPE_SECRET_KEY` to the frontend.
