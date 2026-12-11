import { useCallback, useEffect, useRef, useState } from 'react'
import Landing from './components/Landing'
import Deck from './components/Deck'
import Paywall from './components/Paywall'
import Account from './components/Account'
import BottomNav from './components/BottomNav'
import QuizModal from './components/QuizModal'
import { useProgress } from './hooks/useProgress'
import { usePremium } from './lib/premium'
import { pickDailyChallenge } from './lib/daily'
import * as account from './lib/account'
import { CATEGORIES } from './data/categories'
import { useI18n } from './i18n'

export default function App() {
  const { t, lang, deckText } = useI18n()
  const [category, setCategory] = useState(null)
  const progress = useProgress()
  const { setSync, mergeRemote, localAhead } = progress
  const {
    mode, testMode, payBy, premium, byAccount, user,
    justUpgraded, clearUpgraded, signedIn, clearSignedIn, linkFailed, clearLinkFailed, confirming,
    upgrade, restore, signIn, signUp, signInPassword, setPassword, signOut, turnOff,
  } = usePremium()
  const userId = user?.id || null
  const [paywall, setPaywall] = useState(null) // null | reason string
  const [auth, setAuth] = useState(null) // the Sign up / Sign in window: null | { tab, intent }
  const [welcome, setWelcome] = useState(false) // just signed in with a password: say so once
  const [paying, setPaying] = useState(false) // "Pay now" is on its way to the payment page
  const [daily, setDaily] = useState(null) // null | { categoryId, deckName, card, key }
  const [dailyLoading, setDailyLoading] = useState(false)

  // Opens the Premium modal: the upgrade offer on the free plan, the member view
  // once Premium is unlocked. Every Premium button calls this in both states.
  // The reason is text already in the player's language.
  const requestUpgrade = useCallback((reason) => setPaywall(reason || t('pay.reasonDefault')), [t])

  // "Sign up" / "Sign in" (accounts mode). intent 'upgrade': on the way to pay.
  const openAuth = useCallback((tab = 'signin', intent = 'signin') => setAuth({ tab, intent }), [])
  // Signed in — here, or through an emailed link opened in another tab: the
  // sign-in window has done its job.
  useEffect(() => {
    if (userId) setAuth(null)
  }, [userId])

  // "Pay now": straight to the payment page. Where the payment is made for an
  // account and nobody is signed in, the sign-up window comes first; anything
  // else that stops it is explained by the Premium window.
  const payNow = useCallback(async () => {
    if (premium || (payBy !== 'link' && payBy !== 'server')) return requestUpgrade()
    setPaying(true)
    try {
      const r = await upgrade()
      if (r?.redirected) return // leaving for Stripe
      if (r?.needAuth) setAuth({ tab: 'signup', intent: 'upgrade' })
      else requestUpgrade(r?.offline ? t('pay.offline') : undefined)
    } catch {
      requestUpgrade(t('pay.checkoutFailed'))
    } finally {
      setPaying(false)
    }
  }, [premium, payBy, upgrade, requestUpgrade, t])

  // Daily Challenge: a deterministic random card for today, played on Hard.
  // The card comes with its text in the chosen language where that exists.
  const openDaily = useCallback(async () => {
    setDailyLoading(true)
    try {
      const d = await pickDailyChallenge(import.meta.env.BASE_URL, lang)
      if (d) setDaily(d)
    } catch {
      /* daily data not ready yet */
    } finally {
      setDailyLoading(false)
    }
  }, [lang])
  const dailyDeck = daily && CATEGORIES.find((c) => c.id === daily.categoryId)

  // Bottom-nav (mobile) destinations.
  const goHome = () => {
    setCategory(null)
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
  }
  const goDecks = () => {
    const wasDeck = !!category
    setCategory(null)
    setTimeout(
      () => document.getElementById('decks')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      wasDeck ? 160 : 0,
    )
  }

  // accounts mode: push progress to the server as it's recorded…
  useEffect(() => {
    if (mode !== 'accounts') return
    setSync((deck, cardId, entry) => account.pushProgressRow(deck, cardId, entry))
    return () => setSync(null)
  }, [mode, setSync])

  // …and pull it back on sign-in so it follows the player across devices. What was
  // played on this device before signing in goes up to the account at the same time.
  useEffect(() => {
    if (mode !== 'accounts' || !userId) return
    let dead = false
    account.loadRemoteProgress().then((rows) => {
      if (dead || !rows) return // not read (offline?) — try again on the next sign-in
      const ahead = localAhead(rows)
      mergeRemote(rows)
      if (ahead.length) account.pushProgressRows(ahead)
    })
    return () => {
      dead = true
    }
  }, [mode, userId, mergeRemote, localAhead])

  // Back from an emailed sign-in link. A player who was on the way to Premium gets
  // the offer back, now with the pay button; anyone else gets a short confirmation.
  const resumeUpgrade = Boolean(signedIn && signedIn.intent === 'upgrade' && !signedIn.premium)
  useEffect(() => {
    if (!resumeUpgrade) return
    setPaywall(t('pay.reasonSignedIn'))
    clearSignedIn()
  }, [resumeUpgrade, clearSignedIn, t])

  // An emailed link that had expired or was already used. On the way to Premium the
  // offer comes back with its email box; otherwise a short message says what to do.
  const retryUpgrade = linkFailed === 'upgrade' && payBy === 'server' // only that offer has the email box
  useEffect(() => {
    if (!retryUpgrade) return
    setPaywall(t('pay.reasonLinkExpired'))
    clearLinkFailed()
  }, [retryUpgrade, clearLinkFailed, t])

  // Paid, but Stripe's confirmation is taking longer than usual: say so once in the
  // Premium window, which shows no pay button while a payment is being confirmed.
  const toldLate = useRef(false)
  useEffect(() => {
    if (confirming !== 'late' || toldLate.current) return
    toldLate.current = true
    setPaywall((open) => open || t('pay.reasonConfirming'))
  }, [confirming, t])

  // Toasts clear themselves when their animation ends; this covers browsers set to
  // reduce motion, where the animation (and so that event) never runs.
  useEffect(() => {
    if (!justUpgraded && !signedIn && !linkFailed && !welcome) return
    const timer = setTimeout(() => {
      clearUpgraded()
      clearSignedIn()
      clearLinkFailed()
      setWelcome(false)
    }, 5200)
    return () => clearTimeout(timer)
  }, [justUpgraded, signedIn, linkFailed, welcome, clearUpgraded, clearSignedIn, clearLinkFailed])

  return (
    <div className="app">
      <div className="bg-stars" aria-hidden="true" />

      {/* Floating premium control — only on the deck view; the home nav has its own. */}
      {category && (
        <button
          type="button"
          className={`premium-corner ${premium ? 'is-premium' : ''}`}
          onClick={() => requestUpgrade()}
          title={t(premium ? 'pay.cornerTitlePremium' : 'pay.cornerTitleFree')}
        >
          {premium ? `👑 ${t('nav.premium')}` : `✦ ${t('premium.go')}`}
        </button>
      )}

      {category ? (
        <Deck
          category={category}
          progress={progress}
          premium={premium}
          onUpgrade={requestUpgrade}
          onBack={() => setCategory(null)}
        />
      ) : (
        <Landing
          onEnter={setCategory}
          premium={premium}
          onUpgrade={requestUpgrade}
          onDaily={openDaily}
          progress={progress}
          mode={mode}
          payBy={payBy}
          paying={paying}
          user={user}
          onAuth={openAuth}
          onPayNow={payNow}
          onSetPassword={setPassword}
          signOut={signOut}
          restore={restore}
        />
      )}

      {paywall && (
        <Paywall
          reason={paywall}
          mode={mode}
          payBy={payBy}
          user={user}
          premium={premium}
          byAccount={byAccount}
          confirming={Boolean(confirming)}
          testMode={testMode}
          onUpgrade={upgrade}
          onRestore={restore}
          onSignIn={signIn}
          onAuth={openAuth}
          onSignOut={signOut}
          onTurnOff={turnOff}
          onClose={() => setPaywall(null)}
        />
      )}

      {/* after the Premium window, so it opens on top of it */}
      {auth && (
        <Account
          tab={auth.tab}
          intent={auth.intent}
          onSignUp={signUp}
          onSignIn={signInPassword}
          onLink={signIn}
          onDone={() => {
            const toPay = auth.intent === 'upgrade' && !premium
            setAuth(null)
            if (toPay) setPaywall(t('pay.reasonSignedIn')) // the offer again, now with the pay button
            else setWelcome(true)
          }}
          onClose={() => setAuth(null)}
        />
      )}

      {justUpgraded && (
        <div className="toast" role="status" onAnimationEnd={clearUpgraded}>
          👑 {t('toast.unlocked')}
        </div>
      )}

      {confirming === 'checking' && (
        <div className="toast toast-stay" role="status">
          ⏳ {t('toast.confirming')}
        </div>
      )}

      {signedIn && !resumeUpgrade && !justUpgraded && (
        <div className="toast" role="status" onAnimationEnd={clearSignedIn}>
          {signedIn.premium ? `👑 ${t('toast.welcomeBack')}` : `✓ ${t('toast.signedIn')}`}
        </div>
      )}

      {welcome && !signedIn && !justUpgraded && (
        <div className="toast" role="status" onAnimationEnd={() => setWelcome(false)}>
          ✓ {t('toast.signedIn')}
        </div>
      )}

      {linkFailed && !retryUpgrade && (
        <div className="toast" role="status" onAnimationEnd={clearLinkFailed}>
          {t('toast.linkExpired')}
        </div>
      )}

      {daily && (
        <QuizModal
          key={`daily-${daily.key}-${daily.card.id}`}
          card={daily.card}
          categoryId={daily.categoryId}
          deckName={dailyDeck ? deckText(dailyDeck).name : daily.deckName}
          daily
          progress={progress}
          premium={premium}
          onUpgrade={requestUpgrade}
          onClose={() => setDaily(null)}
        />
      )}

      <BottomNav
        active={category ? 'decks' : 'home'}
        premium={premium}
        dailyLoading={dailyLoading}
        onHome={goHome}
        onDecks={goDecks}
        onDaily={openDaily}
        onPremium={() => requestUpgrade()}
      />
    </div>
  )
}
