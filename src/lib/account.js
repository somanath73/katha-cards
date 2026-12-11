// Accounts-mode helpers (Supabase). All no-ops unless BACKEND is on.
import { supabase, BACKEND } from './supabase'

const redirectTo = location.origin + (import.meta.env.BASE_URL || '/')

const ENT_KEY = 'katha-entitlement-v1' // last answer the server gave: { uid, email, active, until, ts }
const PENDING_KEY = 'katha-signin-pending-v1' // a sign-in link was asked for here: { ts, intent }
const PENDING_TTL = 2 * 60 * 60 * 1000 // long enough to find the email and open the link
const PAID_KEY = 'katha-paid-pending-v1' // back from a finished checkout, not confirmed yet: { uid, ts }
const PAID_WAIT_MS = 30 * 60 * 1000 // how long that return is taken at its word
// A renewal reaches us by webhook a little after the old period ends; a paying
// player must not be locked out in between. Keep in step with is_premium() in
// supabase/migrations.
const PERIOD_GRACE_MS = 2 * 24 * 60 * 60 * 1000
const CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000 // for an entitlement with no end date

const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem(k) || 'null')
    } catch {
      return null
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v))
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

// Still inside the paid period (or the short grace after it)? No end date = no expiry.
export const periodActive = (until, now = Date.now()) =>
  !until || new Date(until).getTime() + PERIOD_GRACE_MS > now

// --- session ---------------------------------------------------------------

// Auth events. supabase-js runs this callback in the middle of its own auth work,
// and its documentation advises against calling back into the library from inside
// it — so the event is handed on only after the callback has returned.
export function onAuthChange(cb) {
  if (!BACKEND) return () => {}
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    setTimeout(() => cb(session?.user || null, event), 0)
  })
  return () => data.subscription.unsubscribe()
}

// Who is signed in, from the session kept in this browser (no round trip unless
// the access token has to be renewed). `unreachable` means a stored session
// could not be renewed because the server did not answer — not that it is gone.
export async function readSession() {
  if (!BACKEND) return { user: null, unreachable: false }
  try {
    const { data, error } = await supabase.auth.getSession()
    const user = data?.session?.user || null
    return { user, unreachable: !user && error?.name === 'AuthRetryableFetchError' }
  } catch {
    return { user: null, unreachable: true }
  }
}

export async function currentUser() {
  return (await readSession()).user
}

// Passwordless magic-link sign-in. Doubles as "restore": signing in with the
// account that bought Premium brings the subscription along.
// `intent` ('upgrade' | 'signin') is remembered on this device, so the app can
// pick up where the player left off when the emailed link brings them back.
export async function signInWithEmail(email, intent = 'signin') {
  if (!BACKEND) return { ok: false }
  const { error } = await supabase.auth.signInWithOtp({
    email: String(email || '').trim().toLowerCase(),
    options: { emailRedirectTo: redirectTo },
  })
  if (!error) store.set(PENDING_KEY, { ts: Date.now(), intent })
  return { ok: !error, error: error?.message, rateLimited: error?.status === 429 }
}

// --- email and password -----------------------------------------------------
// The other way in: "Sign up" makes an account with a password, "Sign in" opens
// it. The emailed link above stays as the way back for a forgotten password;
// once in, setPassword() gives the account a new one.

export const MIN_PASSWORD = 8 // the app's own floor; the project may ask for more

const clean = (email) => String(email || '').trim().toLowerCase()

// What went wrong, as one of the few cases the app has words for
// ('acct.err.<issue>' in the language files).
export function authIssue(error) {
  if (!error) return null
  const code = error.code || ''
  const msg = String(error.message || '')
  if (error.name === 'AuthRetryableFetchError') return 'offline' // no answer, or the server is down
  if (error.name === 'AuthSessionMissingError' || code === 'session_not_found' || code === 'reauthentication_needed') return 'session'
  if (error.name === 'AuthWeakPasswordError' || code === 'weak_password') return 'weak'
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) return 'invalid'
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(msg)) return 'unconfirmed'
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered/i.test(msg)) return 'exists'
  if (code === 'same_password') return 'same'
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error.status === 429) return 'rate'
  if (code === 'email_address_not_authorized') return 'mail' // the project cannot send mail to this address
  if (code === 'email_address_invalid' || code === 'validation_failed') return 'email'
  if (code === 'signup_disabled' || code === 'email_provider_disabled') return 'closed'
  return 'other'
}

// Make an account with a password. The server settles which of these it is:
//   signedIn — the project confirms new accounts by itself: the player is in.
//   confirm  — a confirmation link was emailed; the account opens once it is used.
//              `intent` is remembered, as for a sign-in link, for when it brings them back.
//   'exists' — the address already has an account. A project that confirms by email
//              answers that case with a blank look-alike (no identities) and sends
//              nothing, so the form says so itself and points at "Sign in".
export async function signUpWithPassword(email, password, intent = 'signin') {
  if (!BACKEND) return { ok: false, issue: 'other' }
  try {
    const { data, error } = await supabase.auth.signUp({
      email: clean(email),
      password,
      options: { emailRedirectTo: redirectTo },
    })
    if (error) return { ok: false, issue: authIssue(error) }
    if (data?.session) return { ok: true, signedIn: true }
    if (data?.user && Array.isArray(data.user.identities) && !data.user.identities.length) return { ok: false, issue: 'exists' }
    store.set(PENDING_KEY, { ts: Date.now(), intent })
    return { ok: true, confirm: true }
  } catch {
    return { ok: false, issue: 'other' }
  }
}

export async function signInWithPassword(email, password) {
  if (!BACKEND) return { ok: false, issue: 'other' }
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email: clean(email), password })
    if (error) return { ok: false, issue: authIssue(error) }
    return data?.session ? { ok: true } : { ok: false, issue: 'other' }
  } catch {
    return { ok: false, issue: 'other' }
  }
}

// A new password for the signed-in account — also its first one, when the account
// has only ever used emailed links.
export async function setPassword(password) {
  if (!BACKEND) return { ok: false, issue: 'other' }
  try {
    const { error } = await supabase.auth.updateUser({ password })
    return error ? { ok: false, issue: authIssue(error) } : { ok: true }
  } catch {
    return { ok: false, issue: 'other' }
  }
}

// The intent of a sign-in link asked for on this device, or null when none is
// waiting (or it is too old to be why the player is here now).
export function pendingSignIn() {
  const p = store.get(PENDING_KEY)
  return p && Date.now() - (p.ts || 0) < PENDING_TTL ? p.intent || 'signin' : null
}

// The same, handed out once: call it when the link has signed the player in.
export function takePendingSignIn() {
  const intent = pendingSignIn()
  store.del(PENDING_KEY)
  return intent
}

// An emailed link that has expired, or was already used, sends the player back
// with the reason in the address — after the "#", and in newer Supabase versions
// after the "?" as well: …/?error=access_denied&error_code=otp_expired&error_description=…#error=…
// Read once as the page loads and taken out of the address bar, before supabase-js
// looks at it: left in place it would be acted on again at every reload.
function takeLinkError() {
  if (!BACKEND) return null
  try {
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''))
    const query = new URLSearchParams(location.search)
    const fromQuery = query.get('error_description') ? query.get('error_code') || query.get('error') : null
    const code = hash.get('error_code') || hash.get('error') || fromQuery
    if (!code) return null
    for (const k of ['error', 'error_code', 'error_description']) query.delete(k)
    const rest = query.toString()
    history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : ''))
    return code
  } catch {
    return null
  }
}
export const LINK_ERROR = takeLinkError()

// True when an emailed sign-in link opened this page: its tokens are still in the
// address while the modules load (supabase-js reads and removes them a moment later).
export const ARRIVED_BY_LINK = BACKEND && /(^#|&)access_token=/.test(location.hash)

// Signs out this browser only; the player's other devices stay signed in.
// supabase-js tells the server first and, when the server cannot be reached,
// gives up and leaves the session where it is. Signing out has to work offline
// too (think of a shared computer), so in that case — or when the server takes
// too long — the stored session is taken away here.
export async function signOut() {
  forgetEntitlement()
  store.del(PENDING_KEY)
  store.del(PAID_KEY)
  if (!BACKEND) return
  const failed = { error: true }
  const told = supabase.auth.signOut({ scope: 'local' }).catch(() => failed)
  const slow = new Promise((resolve) => setTimeout(() => resolve(failed), 2500))
  const { error } = await Promise.race([told, slow])
  if (!error) return
  try {
    localStorage.removeItem(supabase.auth.storageKey)
  } catch {
    /* nothing more we can do */
  }
}

// --- a payment waiting to be confirmed --------------------------------------
// Stripe sends the player back the moment they have paid; its message to the
// server (the webhook) can trail by seconds, now and then by minutes. That return
// is remembered here, so the app keeps waiting — across reloads — and does not
// offer the pay button again to someone who has just paid.
export function notePaidCheckout(uid) {
  store.set(PAID_KEY, { uid, ts: Date.now() })
}

export function paidCheckoutPending(uid) {
  const p = store.get(PAID_KEY)
  return Boolean(p && uid && p.uid === uid && Date.now() - (p.ts || 0) < PAID_WAIT_MS)
}

export function clearPaidCheckout() {
  store.del(PAID_KEY)
}

// --- entitlement -----------------------------------------------------------

// Server-verified entitlement (RLS: a user can only read their own row). When the
// server cannot be reached, its last answer for this account still counts until
// the paid period runs out, so Premium keeps working offline.
export async function fetchEntitlement(user) {
  if (!BACKEND || !user) return false
  const { data, error, status } = await supabase
    .from('entitlements')
    .select('is_premium,current_period_end')
    .eq('user_id', user.id)
    .maybeSingle()
  if (error) {
    const noAnswer = !status || status >= 500 // offline, timed out, or the server is down
    return noAnswer ? Boolean(cachedEntitlement(user.id)?.active) : false
  }
  const until = data?.current_period_end || null
  const active = Boolean(data?.is_premium) && periodActive(until)
  store.set(ENT_KEY, { uid: user.id, email: user.email || '', active, until, ts: Date.now() })
  return active
}

// The last entitlement the server confirmed in this browser, re-checked against
// today's date. Pass a user id to accept it for that account only.
export function cachedEntitlement(uid) {
  const c = store.get(ENT_KEY)
  if (!c || !c.uid || (uid && c.uid !== uid)) return null
  const fresh = c.until ? periodActive(c.until) : Date.now() - (c.ts || 0) < CACHE_MAX_AGE_MS
  return { uid: c.uid, email: c.email || '', until: c.until || null, active: Boolean(c.active) && fresh }
}

export function forgetEntitlement() {
  store.del(ENT_KEY)
}

// Start a real Stripe Checkout via the edge function (must be signed in).
export async function startCheckoutBackend(successUrl, cancelUrl) {
  const { data, error } = await supabase.functions.invoke('create-checkout', {
    body: { successUrl, cancelUrl },
  })
  if (error) {
    const res = error.context // the function's HTTP response, when it answered at all
    if (res?.status === 401) return { needAuth: true } // the session ran out: sign in again
    let detail = ''
    try {
      detail = (await res.clone().json())?.error || ''
    } catch {
      /* no readable body */
    }
    console.warn('[katha] checkout could not start:', detail || error.message)
    throw error
  }
  if (data?.url) {
    location.href = data.url
    return { redirected: true }
  }
  throw new Error('no checkout url')
}

// Premium (medium/hard) questions — RLS returns rows ONLY to a premium account.
export async function fetchPremiumQuestions(deck, cardId) {
  if (!BACKEND) return []
  const { data } = await supabase
    .from('premium_questions')
    .select('q,idx')
    .eq('deck', deck)
    .eq('card_id', cardId)
    .order('idx')
  return (data || []).map((r) => r.q)
}

// --- progress sync --------------------------------------------------------
const PAGE = 1000 // the Data API returns at most this many rows per request

// Every progress row of the signed-in player, or null when it could not be read
// (so the caller never mistakes "no answer" for "nothing saved").
export async function loadRemoteProgress() {
  if (!BACKEND) return null
  const rows = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('progress')
      .select('deck,card_id,best,plays,seen')
      .order('deck')
      .order('card_id')
      .range(from, from + PAGE - 1)
    if (error) return null
    rows.push(...(data || []))
    if (!data || data.length < PAGE) return rows
  }
}

// rows: [{ deck, card_id, best, plays, seen }]
export async function pushProgressRows(rows) {
  if (!BACKEND || !rows?.length) return
  const user = await currentUser()
  if (!user) return
  const stamp = new Date().toISOString()
  const count = (n) => Math.max(0, Math.floor(Number(n) || 0))
  for (let i = 0; i < rows.length; i += 500) {
    await supabase.from('progress').upsert(
      rows.slice(i, i + 500).map((r) => ({
        user_id: user.id,
        deck: r.deck,
        card_id: r.card_id,
        // kept inside the table's checks, so one odd local entry can't sink the batch
        best: Math.min(100, count(r.best)),
        plays: count(r.plays),
        seen: Array.isArray(r.seen) ? r.seen.filter((id) => typeof id === 'string').slice(0, 300) : [],
        updated_at: stamp,
      })),
      { onConflict: 'user_id,deck,card_id' },
    )
  }
}

export const pushProgressRow = (deck, cardId, entry) =>
  pushProgressRows([{ deck, card_id: cardId, best: entry.best, plays: entry.plays, seen: entry.seen }])
