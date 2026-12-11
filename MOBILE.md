# Katha Cards — Native apps (App Store + Google Play)

The web app is wrapped with **Capacitor 8**. The same React/Vite codebase ships
three ways with no separate fork:

| Build | Command | Base path | Payments |
| --- | --- | --- | --- |
| Web (GitHub Pages) | `npm run build` | `/katha-cards/` | Stripe (web) |
| iOS / Android | `npm run cap:sync` | `/` | **RevenueCat → App Store / Play** |
| Dev | `npm run dev` | `/` | local test unlock |

Apple and Google **require** digital goods to use their in‑app purchase systems,
so the native builds sell Premium through **RevenueCat** (StoreKit / Play
Billing) instead of Stripe. The switch is automatic at runtime
(`Capacitor.isNativePlatform()` in `src/lib/iap.js` + `src/lib/premium.js`).
The store builds have no accounts and no web payment link.

Nothing here has been built or run on a phone yet: this PC has no Mac and no
Android tools. The first Codemagic builds and the first TestFlight / internal
test installs are the real test.

---

## What's already done (code side)

- `capacitor.config.json` — appId `com.kathacards.app`, dark splash.
- `ios/` and `android/` native projects, with all plugins linked (App,
  StatusBar, SplashScreen, RevenueCat). Version 1.0.
- App icons + splash in both projects (regenerate with `npm run cap:assets`).
- `codemagic.yaml` — two build workflows, **iOS – TestFlight** and
  **Android – Play internal**. Each stamps the build with a rising build number,
  and the Android one signs the release with the keystore you upload to Codemagic.
- Purchases (`src/lib/iap.js`): buy, restore, and the price shown is the store's
  own price for the buyer's country. The paywall has **Restore purchases**, the
  auto‑renew wording and Terms / Privacy links.
- `public/privacy.html`, `public/terms.html`, `public/support.html`.
- Store text in `STORE-LISTING.md`; six iPhone screenshots in
  `store-assets/screenshots/ios/`.

Until a RevenueCat key is set in `src/lib/iap.js`, the store build unlocks
Premium **for free** and says payments are not connected. Do not send a build
like that for review.

---

## Prices by country

| Where | United States | India | Other countries |
| --- | --- | --- | --- |
| App Store | $1.00 | ₹99 | Apple's converted price (editable per country) |
| Google Play | $1.00 | ₹99 | Google's converted price (editable per country) |
| Website (Stripe) | $1.00 | ₹99 | $1.00 |

- **Store apps.** You set the prices in each store (steps A5 and G6). The app
  asks the store for the price and shows exactly that, in the buyer's currency.
- **Website.** `BILLING.price` (`$1`) and `BILLING.localPrices` (`IN: '₹99'`) in
  `src/lib/premium.js` are what the site *shows*; India is recognised by the
  device's time zone. What a buyer is *charged* is the Stripe price behind the
  payment link. For the two to agree, that Stripe price must be **USD 1.00 with
  INR 99 added as a second currency** (Stripe: open the product, add a price, use
  "add another currency"). Stripe then shows rupees to buyers in India by itself.
  A Stripe price cannot be edited once made, so this is a new price; point the
  payment link at it, and if the link's address changes, put the new address in
  `BILLING.paymentLink`.
- To see what a buyer in India gets, open the payment link with
  `?prefilled_email=test%2Blocation_IN%40example.com` added to it. Look only; do
  not pay.

---

## Publishing, step by step

Menu names in these consoles change now and then; take the nearest match.

### Before either store

1. **Merge the work into `main`.** Codemagic builds from GitHub.
2. **RevenueCat** — make a free account at revenuecat.com and a project named
   Katha Cards. It connects the app to both stores' subscriptions.
3. **Codemagic** — sign up at codemagic.io with GitHub and add the
   `katha-cards` repository. It reads `codemagic.yaml` from the repository.

### Apple App Store

- **A1. Membership.** Apple Developer Program, $99 a year (you have this).
- **A2. App ID.** developer.apple.com → Account → Certificates, Identifiers &
  Profiles → Identifiers → add an App ID with the bundle ID
  `com.kathacards.app`.
- **A3. App record.** appstoreconnect.apple.com → Apps → New App: iOS, name
  Katha Cards, language English (U.S.), that bundle ID, any SKU (`kathacards`).
- **A4. Paid Apps agreement.** App Store Connect → Business: accept the Paid
  Apps agreement and add your bank and tax details. Subscriptions cannot be
  sold or tested until it is active.
- **A5. The subscription.** In the app → Subscriptions: make a group (Premium),
  then a subscription with product ID `katha_premium_monthly`, duration 1 month.
  Price: choose United States and $1.00 (under "See Additional Prices" if it is
  not in the short list). Then, in the list of countries, change India to ₹99.
  Add a display name and description, and a screenshot of the Premium screen
  for the reviewer.
- **A6. Two keys** (App Store Connect → Users and Access → Integrations). Each
  downloads once as a `.p8` file; keep both safe and never put them in the
  repository.
  - *App Store Connect API* key with App Manager access → for Codemagic. Note
    its Key ID and the Issuer ID.
  - *In‑App Purchase* key → for RevenueCat.
- **A7. RevenueCat.** Add an App Store app (bundle ID, the In‑App Purchase key).
  Add the product `katha_premium_monthly`. Make an Entitlement named exactly
  **`premium`** and attach the product. Put the product in the current
  Offering as its monthly package. Copy the **public** Apple SDK key (`appl_…`)
  into `iosApiKey` in `src/lib/iap.js`, then commit and push.
- **A8. Codemagic signing.** Team settings → Team integrations → Developer
  Portal → Manage keys: add the App Store Connect API key and name it exactly
  **`KathaCards_ASC`**. Then codemagic.yaml settings → Code signing identities:
  add a distribution certificate (iOS certificates) and the App Store
  provisioning profile for `com.kathacards.app` (iOS provisioning profiles; make
  the profile at developer.apple.com → Profiles first if none is offered).
- **A9. Build.** Codemagic → Start new build → workflow **iOS – TestFlight**,
  branch `main`. The build lands in App Store Connect → TestFlight. Answer the
  encryption question there (the app only uses ordinary HTTPS).
- **A10. Test on an iPhone.** Install the TestFlight app, add yourself as a
  tester, and make a sandbox tester (Users and Access → Sandbox) so buying costs
  nothing. Check: decks and pictures, the three languages, Go Premium, Restore
  purchases, the Terms and Privacy links, and that the price shown is the
  store's.
- **A11. The listing.** On the version page: screenshots, description,
  keywords, support and privacy addresses (all in `STORE-LISTING.md`), the build,
  and under In‑App Purchases and Subscriptions the subscription from A5 (the
  first one has to go in with a version). Fill in App Privacy and the age
  rating. The project targets iPhone and iPad, so Apple also asks for 13‑inch
  iPad screenshots (2064×2752), which are not made yet; setting the Xcode
  project to iPhone only removes that.
- **A12. Submit for review.** Usually one to three days.

### Google Play

- **G1. Account.** play.google.com/console, $25 once, with identity checks. A
  *personal* account made after 13 November 2023 must run a closed test with at
  least 12 testers for 14 days in a row before it may publish (G10). An
  organisation account does not have that rule.
- **G2. Upload keystore.** Needs Java's `keytool` (installing Android Studio
  gives you one). Run this, choose the passwords yourself, and keep the file and
  the passwords for good:

  ```bash
  keytool -genkey -v -keystore kathacards-upload.keystore -storetype JKS -keyalg RSA -keysize 2048 -validity 10000 -alias kathacards
  ```

  In Codemagic → Team settings → codemagic.yaml settings → Code signing
  identities → Android keystores: upload it with the reference name exactly
  **`KathaCardsKeystore`**. Never put the keystore in the repository.
- **G3. Create the app.** Play Console → Create app: Katha Cards, English,
  Game, Free.
- **G4. Service account.** Google Cloud Console → IAM & Admin → create a service
  account and a JSON key for it. Play Console → Users and permissions → invite
  that account's address, with access to this app's releases and, for
  RevenueCat, to its orders, subscriptions and financial data. In Codemagic, add
  the JSON as a secret variable named `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS` in a
  variable group named **`google_play`**. Google can take a day before a new
  key works.
- **G5. First build, by hand.** Codemagic → Start new build → workflow
  **Android – Play internal**. Google takes an app's very first upload only by
  hand, so the build's publishing step fails this once: download the `.aab` from
  the build's artifacts and upload it in Play Console → Testing → Internal
  testing → Create new release. Later builds upload themselves, as drafts.
- **G6. The subscription.** Play Console → Monetize → Subscriptions (needs a
  payments profile and the build from G5): product ID `katha_premium_monthly`,
  a base plan `monthly` that renews every month. Set the price to $1.00 for the
  United States and change India to ₹99. Activate it.
- **G7. RevenueCat.** Add a Play Store app (package `com.kathacards.app`, the
  JSON key from G4). Add the product, attach it to the entitlement `premium`
  and to the same Offering's monthly package. Copy the **public** Google SDK key
  (`goog_…`) into `androidApiKey` in `src/lib/iap.js`, commit, push, build again.
- **G8. Test.** Play Console → Setup → License testing: add your Gmail address
  so buying costs nothing. Install from the internal test link and check the
  same things as in A10.
- **G9. The listing and the forms.** Store listing: text from
  `STORE-LISTING.md`, the 512×512 icon, a **1024×500 feature graphic** and at
  least two phone screenshots no taller than 2:1 (neither is made yet; the
  iPhone set is too tall). App content: privacy policy address, no ads, no
  sign‑in needed, content rating, target age 13 and over, Data safety.
- **G10. Closed test, then production.** Testing → Closed testing: add 12 or
  more testers' Gmail addresses and send them the opt‑in link; they must stay
  opted in for 14 days. Then apply for production access on the Dashboard and,
  once granted, make a production release.

---

## Daily build commands (with a Mac or Android Studio)

```bash
npm run cap:sync       # build web (native mode) + copy into ios/ and android/
npm run cap:android    # sync, then open Android Studio
npm run cap:ios        # sync, then open Xcode   (Mac only)
npm run cap:assets     # regenerate icons/splash after changing assets/logo.png
```

Codemagic runs the build and sync itself; these are only for building on your
own machine.

---

## Compliance forms

- **Privacy policy:** `https://somanath73.github.io/katha-cards/privacy.html`.
  **Terms:** `…/terms.html`. **Support:** `…/support.html`.
- **Apple App Privacy / Google Data safety.** The store builds have no accounts
  and no ads. RevenueCat keeps the purchase history to check the subscription;
  its guides "Apple App Privacy" and "Google Play's Data Safety" list the exact
  answers to give.
- **Age rating:** both stores' questionnaires; a general‑audience trivia game.
- **Sign in with Apple** and **in‑app account deletion** apply only to apps with
  accounts. The store builds have none.

---

## Gotchas

- The bundle ID `com.kathacards.app` is permanent once a store record exists.
  To change it first: edit `appId` in `capacitor.config.json`, delete `ios/` and
  `android/`, then `npx cap add ios && npx cap add android && npm run cap:sync`.
- Native uses a *copied* snapshot of `dist/`, not the live source: a web change
  reaches the phones only through a new build.
- The Codemagic build needs Node 22 and, for Android, Java 21 (set in
  `codemagic.yaml`); the GitHub Pages deploy is separate and unchanged.
- iOS uses Swift Package Manager (no CocoaPods), so `cap add ios` works from
  Windows; compiling and signing still need a Mac or Codemagic.
- `ios/` and `android/` are committed so Codemagic can build them.
