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
India (regions), Pooja Process, Poojas & Vrats, Traditional Foods, Andhra
Politics (leaders, parties, events, schemes, places) and Financial Scams (Indian
cases, world cases, scam types, watchdogs, staying safe) work this way.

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

## Languages

The app speaks English (the default), Telugu and Hindi. The choice sits on the
first screen and in the profile, is remembered on the device (`katha-lang-v1`)
and sets the page's `lang`. English is the source: a translation never changes
an English data file, and whatever is not translated yet is shown in English.

| What | Where | Loaded |
| --- | --- | --- |
| The app's own text, deck names and taglines | `src/i18n/en.js` (bundled), `te.js`, `hi.js` | only the chosen language's file |
| Card titles, sub-titles, descriptions, a deck's own type labels | `public/data/<deck>/i18n/<lang>/cards.json` | with the deck |
| Questions | `public/data/<deck>/i18n/<lang>/questions/<cardId>.json` | with the card's quiz |

A translated question file holds text only — the question, the four options in
the English order and the explanation. It has no answer key: the right answer
is always read from the English bank. Every translated item also carries a hash
of the English text it was made from, so when the English wording changes the
app shows English for that item and the check below reports it as stale.

Translations are written as text drafts and compiled, like the question banks:

```
node scripts/i18n-source.mjs <deck>                 # English text → .content/_i18n/src/<deck>/
node scripts/i18n-source.mjs <deck> --first3        # the three questions a free player gets, 25 cards to a file
node scripts/i18n-source.mjs <deck> --rest          # only what is not translated yet; lists what each language still needs
.content/_i18n/<lang>/<deck>/cards-N.txt            # translated card text (git-ignored)
.content/_i18n/<lang>/<deck>/first3-N.txt           # translated questions of many cards (git-ignored)
.content/_i18n/<lang>/<deck>/<cardId>.txt           # one card's translated questions (git-ignored)
node scripts/build-i18n.mjs <deck> <te|hi> [--cards a,b] [--check] [--warnings]
node scripts/validate-i18n.mjs [deck] [te|hi]       # translated files line up with the English ones
node scripts/validate-i18n.mjs --app                # the app's own text: every key, placeholder and script
```

A card's questions can be translated in pieces. The build joins a card's own
draft with the shared drafts (`first3-N.txt`, `daily-N.txt`), in the English
order. A bank that does not hold every question yet is partial: the app looks
questions up by id and shows the missing ones in English.

When an English question or card text is changed after it was translated, its
translation is stale. The build remembers what each translation was compiled
against (`.content/_i18n/<lang>/<deck>/_built/`, git-ignored), leaves a stale
one out so that the app shows English for it, and lists its id. Translate it
again and build; where the old translation still fits the new English, pass
`--keep <cardId or questionId,...>` to the build. On a machine without those
`_built` files the build cannot tell, so translate again before building there.

A new piece of app text needs its key in all three files of `src/i18n/`;
`validate-i18n.mjs --app` fails when one is missing. A new deck needs
`deck.<id>.name` and `deck.<id>.tag` there too.

## Player progress

Stored in localStorage under `katha-progress-v1`: per-card plays, best score
(0–3 stars), and seen question ids. Clear site data to reset.

## Free vs Premium

Every question already carries a `difficulty` of `easy` / `medium` / `hard`.

- **Free** — only the **easy** questions, and the *same* fixed set each time.
- **Premium** ($1/month) — a difficulty picker (all / easy / medium / hard)
  and a fresh, randomised, unseen-preferring draw across the full bank.

Gating lives in `drawQuestions()` ([src/lib/random.js](src/lib/random.js)) and
the difficulty picker in the card reveal. Premium state is in
[src/lib/premium.js](src/lib/premium.js) (`katha-premium-v1`).

Billing is **Stripe**. Two deployment options, both optional (the app works
statically until you wire one up):

- **Accounts mode (recommended)** — [`supabase/`](supabase/): Sign up / Sign in
  (email and password, with an emailed link as the way back in), cross-device
  progress sync and a daily free allowance. "Pay now" keeps using the Payment
  Link below until `VITE_SERVER_CHECKOUT=true`, which adds server-verified
  entitlement and **content-protected** medium/hard questions (RLS). Turns on
  when the `VITE_SUPABASE_*` env vars are set (see [.env.example](.env.example) +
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
