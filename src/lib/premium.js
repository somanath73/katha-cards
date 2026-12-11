import { useCallback, useEffect, useRef, useState } from 'react'
import { BACKEND } from './supabase'
import * as account from './account'
import { isNative, iapConfigured, isPremiumNative, purchasePremiumNative, restorePremiumNative } from './iap'

// ---------------------------------------------------------------------------
// Billing config. Katha Cards is a static site, so real recurring payments run
// through a tiny Cloudflare Worker (see /worker) that talks to Stripe.
//
//   apiBase  — deployed Worker origin. When set, checkout uses a real Stripe
//              Checkout Session and premium is VERIFIED server-side. Entitlement
//              follows the customer's EMAIL, so it restores on any device.
//   paymentLink — a Stripe Payment Link URL. Simpler fallback when no Worker is
//              deployed: real payment, but entitlement is trust-on-redirect.
//              The link's "After payment" setting in Stripe MUST redirect to
//              <site>/?upgrade=success (not Stripe's own confirmation page):
//              that return is the only thing that unlocks Premium in this mode.
//              Nothing can look a subscription up later, so "Restore by email"
//              is hidden (see canRestoreByEmail).
//   serverCheckout — accounts mode only (Supabase): which of the two takes the
//              payment. Off: the Payment Link above, exactly as without
//              accounts — Premium unlocks on the device that returns from the
//              payment, and the payment carries the signed-in player's account
//              id as its reference. On: the create-checkout function and the
//              Stripe webhook (supabase/README.md, step 3) — the player signs in
//              first, and Premium is confirmed by the server and follows the
//              account. It is on when VITE_SERVER_CHECKOUT is "true" at build
//              time (.env.example). Turn it on only once a test payment has
//              unlocked Premium through the webhook: until the webhook works, a
//              player would pay and stay locked.
//   price/period — display strings only; keep them equal to the Stripe price.
//   localPrices — the price shown in particular countries (ISO country code →
//              display string). Display only, like `price`: each one must equal
//              that currency's amount on the Stripe price (Stripe picks the
//              currency by where the buyer is), or the offer and the checkout
//              page disagree. The store apps show the store's own price instead.
//
// With neither set, the Upgrade button unlocks locally so the flow is testable
// before Stripe is wired up.
// ---------------------------------------------------------------------------
export const BILLING = {
  apiBase: '', // e.g. 'https://katha-billing.YOURNAME.workers.dev'
  paymentLink: 'https://buy.stripe.com/aFafZh9Jn6wd7Gs5f8dIA00', // KathaCards, monthly; the amount charged is the price set on this link in Stripe
  serverCheckout: import.meta.env.VITE_SERVER_CHECKOUT === 'true',
  price: '$1',
  localPrices: { IN: '₹99' },
  period: 'month',
  launchNote: 'Launch price', // shown under the price; clear later for normal pricing
}

// Which country's price to show. There is no server to ask and no look-up service
// is called: the device's own time zone is the signal, and all of India keeps one
// zone (under its current name and its older one). Anywhere else: the main price.
const ZONE_COUNTRY = { 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN' }
export function priceCountry() {
  try {
    return ZONE_COUNTRY[Intl.DateTimeFormat().resolvedOptions().timeZone] || null
  } catch {
    return null
  }
}

// The price to show on this device (web, and the store apps until the store's own
// price arrives).
export const displayPrice = () => BILLING.localPrices[priceCountry()] || BILLING.price

// Test mode: nothing takes a payment yet, so the Upgrade button unlocks Premium on
// the device for free. True on the web while there is no Worker, Payment Link or
// Supabase backend, and in the native apps while there is no RevenueCat key.
export const billingTestMode = () =>
  isNative() ? !iapConfigured() : !BACKEND && !BILLING.apiBase && !BILLING.paymentLink

// Accounts mode: what takes the payment — 'server' (create-checkout and the
// webhook) or 'link' (the Payment Link; Premium is then kept on the device). With
// no Payment Link to fall back on, the server is the only way there is.
const accountBilling = () => (!BACKEND ? null : BILLING.serverCheckout || !BILLING.paymentLink ? 'server' : 'link')

// Where "Pay now" leads, for the screens that word their buttons by it:
//   'store'  the App Store / Google Play (native apps)
//   'test'   nowhere yet: the button unlocks Premium free
//   'server' Stripe Checkout made for the signed-in account
//   'link'   the Stripe Payment Link (or the Worker), no account needed
export const payBy = () =>
  isNative() ? 'store' : billingTestMode() ? 'test' : accountBilling() === 'server' ? 'server' : 'link'

// "Restore by email" (web, no accounts) needs something that can check who has
// paid: the Worker. In test mode it is a free unlock like the Upgrade button. With
// only a Payment Link there is nothing to ask, so the option is not offered.
export const canRestoreByEmail = () => Boolean(BILLING.apiBase) || billingTestMode()

// At-a-glance Free vs Premium so the paywall shows what free already gives you.
// `key` names the row's text in the language files (src/i18n: 'plan.<key>');
// `label` is that text in English, kept here for reference.
export const PLAN_COMPARE = [
  { key: 'easy', label: 'Easy questions, every deck', free: true, prem: true },
  { key: 'levels', label: 'Medium & Hard difficulty', free: false, prem: true },
  { key: 'fresh', label: 'A fresh, random draw every time', free: false, prem: true },
  { key: 'bank', label: 'The full question bank', free: false, prem: true },
  { key: 'future', label: 'Future decks & artwork', free: false, prem: true },
]

const PREMIUM_KEY = 'katha-premium-v1'
const DEVICE_KEY = 'katha-device-v1'
const EMAIL_KEY = 'katha-email-v1'
const VERIFY_KEY = 'katha-verify-v1' // { premium, ts } — caches the email re-check
const RETURN_PARAM = 'upgrade'
const VERIFY_TTL = 12 * 60 * 60 * 1000 // re-check the email against Stripe twice a day

const base = import.meta.env.BASE_URL || '/'

const ls = {
  get(k) {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v)
    } catch {
      /* ignore */
    }
  },
  del(k) {
    try {
      localStorage.removeItem(k)
    } catch {
      /* ignore */
    }
  },
}

function rid() {
  try {
    return crypto.randomUUID()
  } catch {
    return 'dev-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
  }
}

export function deviceId() {
  let id = ls.get(DEVICE_KEY)
  if (!id) {
    id = rid()
    ls.set(DEVICE_KEY, id)
  }
  return id
}

export const getEmail = () => ls.get(EMAIL_KEY) || ''
const setEmail = (e) => (e ? ls.set(EMAIL_KEY, e) : ls.del(EMAIL_KEY))

export function isPremiumLocal() {
  return ls.get(PREMIUM_KEY) === '1'
}
function setPremiumLocal(v) {
  if (v) ls.set(PREMIUM_KEY, '1')
  else {
    ls.del(PREMIUM_KEY)
    ls.del(VERIFY_KEY)
  }
}

function readVerifyCache() {
  try {
    const c = JSON.parse(ls.get(VERIFY_KEY) || 'null')
    if (c && Date.now() - c.ts < VERIFY_TTL) return Boolean(c.premium)
  } catch {
    /* ignore */
  }
  return null
}
function writeVerifyCache(premium) {
  ls.set(VERIFY_KEY, JSON.stringify({ premium, ts: Date.now() }))
}

const norm = (e) => (e || '').trim().toLowerCase()

async function ask(query) {
  const r = await fetch(`${BILLING.apiBase}/entitlement?${query}`, { headers: { accept: 'application/json' } })
  if (!r.ok) throw new Error('entitlement http ' + r.status)
  const j = await r.json()
  return Boolean(j.premium)
}

// Source of truth: the deployed Worker (which checks Stripe). If an email is on
// file we follow that (restores anywhere, cached to limit Stripe calls); the
// buying device falls back to its device id (kept fresh by webhooks in KV).
async function verifyEntitlement({ force = false } = {}) {
  if (!BILLING.apiBase) return isPremiumLocal()
  const email = getEmail()
  try {
    let active
    if (email) {
      if (!force) {
        const cached = readVerifyCache()
        if (cached !== null) return cached
      }
      active = await ask(`email=${encodeURIComponent(email)}`)
      writeVerifyCache(active)
    } else {
      active = await ask(`device=${encodeURIComponent(deviceId())}`)
    }
    setPremiumLocal(active)
    return active
  } catch {
    return isPremiumLocal()
  }
}

const successUrl = `${location.origin}${base}?${RETURN_PARAM}=success`
const cancelUrl = `${location.origin}${base}?${RETURN_PARAM}=cancel`

// Off to the Stripe Payment Link. `ref` shows on the payment in Stripe as its
// "client reference ID": the account id of a signed-in player, else this device's
// id. It is how a payment is matched to an account afterwards. Nothing else about
// the player goes into the address.
function goToPaymentLink(ref) {
  const u = new URL(BILLING.paymentLink)
  u.searchParams.set('client_reference_id', ref)
  location.href = u.toString()
  return { redirected: true }
}

// Send the player to Stripe (or unlock locally if billing isn't configured yet).
export async function startCheckout() {
  const device = deviceId()
  if (BILLING.apiBase) {
    try {
      const r = await fetch(`${BILLING.apiBase}/create-checkout-session`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ device, successUrl, cancelUrl }),
      })
      const j = await r.json()
      if (j.url) {
        location.href = j.url
        return { redirected: true }
      }
    } catch {
      /* fall through */
    }
  }
  if (BILLING.paymentLink) return goToPaymentLink(device)
  setPremiumLocal(true) // no billing configured — unlock locally for testing
  return { redirected: false, unlocked: true }
}

// Restore an existing subscription on THIS device by email (works after a
// reinstall, on a new phone, in another browser…). Verified live against Stripe.
export async function restoreByEmail(rawEmail) {
  const email = norm(rawEmail)
  if (!email) return false
  if (!BILLING.apiBase) {
    if (!billingTestMode()) return false // Payment Link only: nothing can confirm a subscription
    setEmail(email)
    setPremiumLocal(true) // test mode (no backend)
    return true
  }
  const active = await ask(`email=${encodeURIComponent(email)}`)
  if (active) {
    setEmail(email)
    setPremiumLocal(true)
    writeVerifyCache(true)
  }
  return active
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Accounts mode, back from checkout: how many times to look for Stripe's
// confirmation — quick looks first (1.4 s apart), then slow ones (5 s apart).
const CONFIRM_FAST = 6
const CONFIRM_SLOW = 24

// Strip the ?upgrade= param from the URL and return its value.
function consumeReturn() {
  const params = new URLSearchParams(location.search)
  const status = params.get(RETURN_PARAM)
  if (!status) return null
  params.delete(RETURN_PARAM)
  history.replaceState(null, '', base + (params.toString() ? `?${params}` : '') + location.hash)
  return status
}

// Read (and strip) the return marker once per page load. Done here and not in the
// hook's effect, because React's StrictMode mounts effects twice in development
// and the second run would find the marker already gone.
const RETURNED = consumeReturn()

// One hook, two modes. STATIC: device/email entitlement (localStorage + optional
// Worker). ACCOUNTS: Supabase sign-in (email and password, or an emailed link) and
// progress sync; Premium is the server-verified entitlement of the account, plus —
// while payments go through the Payment Link — this device's own unlock.
export function usePremium() {
  const [premium, setPremium] = useState(() => (BACKEND ? accountBilling() === 'link' && isPremiumLocal() : isPremiumLocal()))
  const [byAccount, setByAccount] = useState(false) // accounts: the server confirmed Premium for the signed-in account
  const [user, setUser] = useState(null)
  const userRef = useRef(null) // the same, for callbacks that must not wait for a render
  useEffect(() => {
    userRef.current = user
  }, [user])
  const [justUpgraded, setJustUpgraded] = useState(false)
  const [signedIn, setSignedIn] = useState(null) // accounts: { intent, premium } right after a sign-in link
  const [linkFailed, setLinkFailed] = useState(null) // accounts: intent of a sign-in link that did not work
  // accounts: a payment was made and its confirmation is on the way — 'checking'
  // for the first few seconds, 'late' once it is taking longer than usual.
  const [confirming, setConfirming] = useState(null)

  useEffect(() => {
    let dead = false
    let unsub = () => {}
    ;(async () => {
      const ret = RETURNED

      // Native app (iOS/Android): entitlement comes from the App Store / Play
      // via RevenueCat — never the web Stripe flow.
      if (isNative()) {
        if (!iapConfigured()) {
          if (!dead) setPremium(isPremiumLocal()) // RevenueCat not wired yet (test mode)
          return
        }
        try {
          const active = await isPremiumNative()
          if (dead) return
          if (active !== null) {
            setPremium(active)
            setPremiumLocal(active)
          }
        } catch {
          if (!dead) setPremium(isPremiumLocal())
        }
        return
      }

      if (BACKEND) {
        // Paying by Payment Link: Premium is kept on the device, as without accounts.
        const linkPay = accountBilling() === 'link'
        const onDevice = () => linkPay && isPremiumLocal()
        // What the server says for the signed-in account, plus the device's own unlock.
        const show = (serverActive) => {
          setByAccount(Boolean(serverActive))
          setPremium(Boolean(serverActive) || onDevice())
        }
        if (linkPay && ret === 'success') {
          // Back from the Payment Link: this device is unlocked, whoever is signed in.
          setPremiumLocal(true)
          setPremium(true)
          setJustUpgraded(true)
        }
        let run = 0 // a newer sign-in state supersedes one still being worked out
        let backFromCheckout = !linkPay && ret === 'success' // Stripe Checkout has just sent the player back
        let byLink = account.ARRIVED_BY_LINK // an emailed sign-in link opened this page
        let lastUid = null
        let lastAt = 0

        const apply = async (u) => {
          const mine = ++run
          lastUid = u?.id || null
          lastAt = Date.now()
          setUser(u)
          if (!u) {
            account.forgetEntitlement() // nobody is signed in: no remembered answer applies
            show(false)
            setConfirming(null)
            return
          }
          if (backFromCheckout) account.notePaidCheckout(u.id)
          backFromCheckout = false
          // A payment made a moment ago that the server has not confirmed yet?
          const waiting = account.paidCheckoutPending(u.id)
          // Otherwise start from the server's last answer for this account, so a
          // subscriber is not shown the free plan while the check is on its way — or
          // failing: supabase-js retries an unanswered request for several seconds.
          if (!waiting && account.cachedEntitlement(u.id)?.active) show(true)
          let active = await account.fetchEntitlement(u)
          if (dead || mine !== run) return
          if (waiting && !active) {
            // Stripe's confirmation usually lands within seconds: look often at
            // first, then every few seconds for a couple of minutes.
            setConfirming('checking')
            for (let i = 0; !active && i < CONFIRM_FAST + CONFIRM_SLOW; i++) {
              if (i === CONFIRM_FAST) setConfirming('late')
              await sleep(i < CONFIRM_FAST ? 1400 : 5000)
              if (dead || mine !== run) return
              active = await account.fetchEntitlement(u)
              if (dead || mine !== run) return
            }
          }
          const upgraded = waiting && active
          if (active) account.clearPaidCheckout()
          setConfirming(waiting && !active ? 'late' : null)
          show(active)
          if (upgraded) setJustUpgraded(true)
          // Did an emailed sign-in link bring the player here? Tell the app once, with
          // what they were doing when they asked for it (if that was on this device).
          if (byLink) {
            byLink = false
            const intent = account.takePendingSignIn() || 'signin'
            if (!upgraded) setSignedIn({ intent, premium: active || onDevice() })
          }
          // supabase-js empties the link's tokens out of the address but leaves a bare "#".
          if (location.href.endsWith('#')) history.replaceState(null, '', location.pathname + location.search)
        }

        unsub = account.onAuthChange((u, event) => {
          if (dead || event === 'INITIAL_SESSION') return // the first read below covers that one
          // supabase-js repeats SIGNED_IN for a session it has only just restored.
          if (event === 'SIGNED_IN' && u && u.id === lastUid && Date.now() - lastAt < 3000) return
          apply(u)
        })

        const s = await account.readSession()
        if (dead) return
        const kept = !s.user && s.unreachable ? account.cachedEntitlement() : null
        if (kept) {
          // Signed in before, but the server can't be reached to renew the session
          // (offline, usually). Go by its last answer until it can be asked again.
          run++
          setUser({ id: kept.uid, email: kept.email })
          show(kept.active)
          return
        }
        // The emailed link did not work (expired, or used before) and nobody is
        // signed in: say so, and remember what the player was trying to do.
        if (account.LINK_ERROR && !s.user) setLinkFailed(account.pendingSignIn() || 'signin')
        await apply(s.user)
        return
      }

      // static mode
      if (ret === 'success') {
        if (BILLING.apiBase) {
          for (let i = 0; i < 5; i++) {
            if (await verifyEntitlement({ force: true })) break
            await sleep(1200)
          }
        } else {
          setPremiumLocal(true)
        }
      }
      const active = await verifyEntitlement()
      if (dead) return
      setPremium(active)
      if (ret === 'success' && active) setJustUpgraded(true)
    })()
    return () => {
      dead = true
      unsub()
    }
  }, [])

  const upgrade = useCallback(async () => {
    if (isNative()) {
      if (!iapConfigured()) {
        setPremiumLocal(true) // RevenueCat not wired yet — unlock locally for testing
        setPremium(true)
        return { unlocked: true }
      }
      try {
        const ok = await purchasePremiumNative()
        if (ok) {
          setPremium(true)
          setPremiumLocal(true)
        }
        return { unlocked: ok }
      } catch (e) {
        if (e?.userCancelled || /cancel/i.test(e?.message || '')) return { cancelled: true }
        throw e
      }
    }
    if (BACKEND) {
      // By Payment Link no account is needed; a signed-in player's id goes along as
      // the payment's reference.
      if (accountBilling() === 'link') return goToPaymentLink(userRef.current?.id || deviceId())
      const s = await account.readSession()
      // No session: the player signs up or signs in first. A session that only
      // could not be renewed (no connection) is not a reason to sign in again.
      if (!s.user) return s.unreachable ? { offline: true } : { needAuth: true }
      const r = await account.startCheckoutBackend(successUrl, cancelUrl)
      if (r?.needAuth) {
        // The server no longer accepts this session (signed out elsewhere, or the
        // account is gone). Drop it here too, so the offer asks for the email again.
        await account.signOut()
        setUser(null)
        setByAccount(false)
        setPremium(false)
        setSignedIn(null)
        setConfirming(null)
      }
      return r
    }
    const r = await startCheckout()
    if (r.unlocked) setPremium(true)
    return r
  }, [])

  // STATIC: verify an existing sub by email. ACCOUNTS: email a magic link
  // (signing in with the checkout email restores the subscription).
  const restore = useCallback(async (email) => {
    if (isNative()) {
      if (!iapConfigured()) {
        setPremium(true) // test mode (no RevenueCat key yet)
        return true
      }
      const ok = await restorePremiumNative()
      if (ok) setPremium(true)
      return ok
    }
    if (BACKEND) {
      const r = await account.signInWithEmail(email)
      return r.ok ? 'sent' : false
    }
    const ok = await restoreByEmail(email)
    if (ok) setPremium(true)
    return ok
  }, [])

  // intent: 'upgrade' when asked for from the Premium offer, else 'signin'.
  const signIn = useCallback(async (email, intent) => account.signInWithEmail(email, intent), [])
  // Email and password: make an account, open it, give it a new password.
  const signUp = useCallback(async (email, password, intent) => account.signUpWithPassword(email, password, intent), [])
  const signInPassword = useCallback(async (email, password) => account.signInWithPassword(email, password), [])
  const setPassword = useCallback(async (password) => account.setPassword(password), [])
  const signOut = useCallback(async () => {
    await account.signOut()
    setUser(null)
    setByAccount(false)
    setPremium(accountBilling() === 'link' && isPremiumLocal()) // an unlock kept on the device stays
    setSignedIn(null)
    setConfirming(null)
  }, [])

  const clearUpgraded = useCallback(() => setJustUpgraded(false), [])
  const clearSignedIn = useCallback(() => setSignedIn(null), [])
  const clearLinkFailed = useCallback(() => setLinkFailed(null), [])

  // Test mode only: put this device back on the free plan, so the upgrade flow can
  // be tried again without clearing site data. With real billing the entitlement
  // belongs to Stripe or the app store and is not ours to switch off.
  const turnOff = useCallback(() => {
    if (!billingTestMode()) return false
    setPremiumLocal(false)
    setEmail('')
    setPremium(false)
    return true
  }, [])

  return {
    mode: isNative() ? 'native' : BACKEND ? 'accounts' : 'static',
    testMode: billingTestMode(),
    payBy: payBy(),
    premium,
    byAccount,
    user,
    justUpgraded,
    clearUpgraded,
    signedIn,
    clearSignedIn,
    linkFailed,
    clearLinkFailed,
    confirming,
    upgrade,
    restore,
    signIn,
    signUp,
    signInPassword,
    setPassword,
    signOut,
    turnOff,
  }
}

// --- free daily allowance --------------------------------------------------
// A generous, client-side soft cap on free question rounds (free content is
// public static JSON, so this can only ever be a nudge). Set to 0 = unlimited.
export const FREE_DAILY_DRAWS = 10
const DRAWS_KEY = 'katha-draws-v1'
const today = () => new Date().toISOString().slice(0, 10)

function readDraws() {
  try {
    const d = JSON.parse(ls.get(DRAWS_KEY) || 'null')
    return d && d.day === today() ? d.count : 0
  } catch {
    return 0
  }
}

export function freeDrawsLeft() {
  if (!FREE_DAILY_DRAWS) return Infinity
  return Math.max(0, FREE_DAILY_DRAWS - readDraws())
}

export function noteFreeDraw() {
  if (!FREE_DAILY_DRAWS) return
  ls.set(DRAWS_KEY, JSON.stringify({ day: today(), count: readDraws() + 1 }))
}
