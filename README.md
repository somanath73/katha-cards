# Katha Cards

A tarot-style trivia app for Indian epics and history. Flip a card, face 3 random
questions drawn from that card's question bank, earn stars, master the deck.

## Run it

```bash
npm install
npm run dev      # opens on http://localhost:5180
```

## How content is organized

Everything is data-driven — no code changes needed to add content.

```
public/data/<categoryId>/
  cards.json                 # deck metadata + 100 cards (art spec per card)
  questions/<cardId>.json    # question bank for one card
src/data/categories.js       # category registry (set live: true to publish)
```

### cards.json

```json
{
  "category": "mahabharat",
  "name": "Mahabharat",
  "questionsPerCard": 30,
  "cards": [
    {
      "id": "arjuna",
      "order": 2,
      "title": "Arjuna",
      "subtitle": "The Peerless Archer",
      "type": "character",        // character | event | place | artifact | concept (or the deck's own, see below)
      "emblem": "bow",            // one of 37 glyph keys in src/components/Emblem.jsx
      "palette": "royal",         // royal | flame | forest | ocean | dusk | dawn
      "description": "..."
    }
  ]
}
```

A deck whose cards do not fit those five types can bring its own. Add a `types`
map next to `cards` — type key → the label of its filter chip — and use the keys
as each card's `type`:

```json
"types": { "north": "North", "west": "West", "south": "South" }
```

The deck screen builds its filter chips from this map, the card face prints the
key, and `scripts/validate-data.mjs` checks every card against it. Temples of
India (regions), Pooja Vidhi, Poojas & Vrats and Traditional Foods work this way.

Card artwork is generated, not stored: each card renders as an SVG tarot frame
(emblem glyph + palette + roman numeral), so the whole deck weighs a few KB and
stays visually consistent. To use real illustrations later, add an `image` field
per card and render it in `src/components/TarotCard.jsx`.

### questions/<cardId>.json

```json
{
  "cardId": "arjuna",
  "questions": [
    {
      "id": "arjuna-q01",
      "difficulty": "easy",       // easy | medium | hard
      "q": "…?",
      "options": ["A", "B", "C", "D"],
      "answer": 2,                // index of correct option
      "explanation": "one sentence"
    }
  ]
}
```

The app draws 3 random questions per flip, preferring ones the player hasn't
seen (tracked in localStorage). Banks can grow to 100+ questions per card with
no code changes — just append to the array.

## Adding a category

1. Add an entry in `src/data/categories.js` with `live: true`.
2. Create `public/data/<id>/cards.json` and `public/data/<id>/questions/*.json`.
3. Add a cover at `public/covers/<id>.webp` (960×645) and give the deck a group
   and difficulty in `META` in `src/components/Landing.jsx`.

Card ids must be unique across every deck — progress is stored by card id — and
a deck should only be `live` once all its banks exist, because the Daily
Challenge draws from any live deck.

### Writing question banks as text

The newer decks are written as plain-text drafts and compiled, which keeps the
answer key in one obvious place and deals the answer positions evenly:

```
.content/<deck>/<cardId>.txt          # draft (git-ignored)
node scripts/build-questions.mjs <deck> [--cards a,b] [--check]
node scripts/validate-data.mjs <deck>
```

A draft is 30 blocks — 10 `@easy`, 12 `@medium`, 8 `@hard` — of six lines each:

```
@easy
Q: In which city does the Taj Mahal stand?
A: Agra
X: Delhi
X: Jaipur
X: Lucknow
E: The Taj Mahal stands on the south bank of the Yamuna at Agra.
```

`A:` is the right answer and the three `X:` lines are wrong ones; the build
script shuffles them (seeded by the question id, so rebuilds are stable), makes
sure the first three questions — the ones free players always see — have three
different answer positions, and refuses a bank with the wrong counts, a repeated
option or an "all of the above". `--check` validates without writing. The card
lists of these decks come from `scripts/seed-<deck>.mjs`.

## Player progress

Stored in localStorage under `katha-progress-v1`: per-card plays, best score
(0–3 stars), and seen question ids. Clear site data to reset.

## Free vs Premium

Every question already carries a `difficulty` of `easy` / `medium` / `hard`.

- **Free** — only the **easy** questions, and the *same* fixed set each time.
- **Premium** ($0.99/month) — a difficulty picker (all / easy / medium / hard)
  and a fresh, randomised, unseen-preferring draw across the full bank.

Gating lives in `drawQuestions()` ([src/lib/random.js](src/lib/random.js)) and
the difficulty picker in the card reveal. Premium state is in
[src/lib/premium.js](src/lib/premium.js) (`katha-premium-v1`).

Billing is **Stripe**. Two deployment options, both optional (the app works
statically until you wire one up):

- **Accounts mode (recommended)** — [`supabase/`](supabase/): magic-link sign-in,
  server-verified entitlement, **content-protected** medium/hard questions (RLS),
  cross-device progress sync, and a daily free allowance. Turns on when the
  `VITE_SUPABASE_*` env vars are set (see [.env.example](.env.example) +
  [supabase/README](supabase/README.md)).
- **No-accounts mode** — [`worker/`](worker/): a small Cloudflare Worker for
  Checkout + webhook + device/email entitlement (no login). Set `BILLING.apiBase`.

A third, simplest option is in use now: a Stripe **Payment Link** in
`BILLING.paymentLink` ([src/lib/premium.js](src/lib/premium.js)). The Upgrade
button sends the buyer to it, and Premium unlocks when Stripe sends them back to
`<site>/?upgrade=success` — so the link's "After payment" setting in Stripe must
be that redirect, not Stripe's own confirmation page. Nothing checks with Stripe
afterwards: Premium stays in the browser that paid, and "Restore by email" is
hidden.

With none of the three configured, the Upgrade button unlocks locally for testing
(test mode: no payment is taken, and the paywall says so in its small print).
Once Premium is unlocked, every Premium button opens a member view instead of the
offer; in test mode it has a "Turn Premium off on this device" link, so the
upgrade flow can be tried again.

## Mobile / install (PWA)

Responsive for phones and installable to the home screen on iOS (Safari → Share
→ Add to Home Screen) and Android (Chrome → Install). Driven by
[`public/manifest.webmanifest`](public/manifest.webmanifest), the generated
chakra app icons, and the apple-mobile-web-app meta tags in `index.html`.
