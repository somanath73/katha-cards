import { useEffect, useState } from 'react'
import { BILLING, PLAN_COMPARE, canRestoreByEmail, displayPrice } from '../lib/premium'
import { premiumPriceNative } from '../lib/iap'
import { useI18n } from '../i18n'

// Mode-aware Premium modal. Every Premium button opens it, whatever the plan.
// On the free plan it is the upgrade offer:
//  static   → Pay now (Stripe/local) + "Restore by email" in the footer.
//  accounts → by Payment Link (payBy 'link'): Pay now, no account needed; "Sign up"
//             and "Sign in" sit in the footer. By server checkout (payBy 'server'):
//             sign in first (emailed link here, or a password through those two
//             links); signing in also restores.
//  native   → Go Premium (App Store / Play via RevenueCat) + "Restore purchases".
// With Premium unlocked it is the member view: what is included, and in test mode
// (no billing connected) a way to put the device back on the free plan.
// accounts, just back from checkout (`confirming`): a short "being confirmed"
// view with no pay button, until Stripe's confirmation arrives.
export default function Paywall({ reason, mode, payBy, user, premium, byAccount, confirming, testMode, onUpgrade, onRestore, onSignIn, onAuth, onSignOut, onTurnOff, onClose }) {
  const { t, tOr, rich, lang } = useI18n()
  const accounts = mode === 'accounts'
  const native = mode === 'native'
  const needAccount = accounts && payBy === 'server' // checkout is made for the signed-in player
  // A real payment on the web is "Pay now"; the stores and test mode keep "Go Premium".
  const payLabel = payBy === 'link' || payBy === 'server' ? 'pay.payNow' : 'pay.cta'
  const base = import.meta.env.BASE_URL || '/'
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [showRestore, setShowRestore] = useState(false) // static: footer email form
  const [email, setEmail] = useState('')

  // In the store apps the price is the store's own, in the buyer's currency; the
  // app's own figure stands in until the store answers (and when it can't be asked).
  const [storePrice, setStorePrice] = useState(null)
  useEffect(() => {
    if (!native) return
    let dead = false
    premiumPriceNative().then((p) => {
      if (!dead && p) setStorePrice(p)
    })
    return () => {
      dead = true
    }
  }, [native])

  // On the web the price is Stripe's: the main one, or the one for the buyer's
  // country (premium.js, localPrices). The billing period is a word.
  const period = tOr(`pay.period.${BILLING.period}`, BILLING.period)
  const price = storePrice || displayPrice()
  const priced = { price, period }
  // BILLING.launchNote is the English wording; other languages have their own.
  const launchNote = BILLING.launchNote && (lang === 'en' ? BILLING.launchNote : t('pay.launch'))

  // "Check your email…" is out of date once the link has signed the player in
  // (it may be opened in another tab while this window stays up).
  const userId = user?.id || null
  useEffect(() => {
    if (userId) setNote('')
  }, [userId])

  const finish = (msg) => {
    setNote(msg)
    setTimeout(onClose, 1200)
  }

  // Test mode: back to the free plan. The modal stays open and turns into the offer.
  const turnOff = () => {
    if (onTurnOff()) setNote(t('pay.turnedOff'))
  }

  const legal = (
    <span className="paywall-fine">
      <a href={`${base}terms.html`} target="_blank" rel="noopener" style={{ color: 'inherit', textDecoration: 'underline' }}>
        {t('pay.terms')}
      </a>
      {' · '}
      <a href={`${base}privacy.html`} target="_blank" rel="noopener" style={{ color: 'inherit', textDecoration: 'underline' }}>
        {t('pay.privacy')}
      </a>
    </span>
  )

  if (premium) {
    return (
      <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal-box paywall">
          <button className="modal-x" onClick={onClose} aria-label={t('quiz.close')}>
            ✕
          </button>

          <div className="paywall-crown">👑</div>
          <h3 className="paywall-title">{t('pay.memberTitle')}</h3>
          <p className="paywall-reason">{t(accounts && byAccount ? 'pay.memberBodyAccount' : 'pay.memberBodyDevice')}</p>

          <div className="paywall-compare paywall-member" role="list" aria-label={t('pay.included')}>
            {PLAN_COMPARE.filter((r) => r.prem).map((r) => (
              <div className="pc-row" role="listitem" key={r.key}>
                <span className="pc-feat">{t(`plan.${r.key}`)}</span>
                <span className="pc-cell pc-prem yes" aria-hidden="true">✓</span>
              </div>
            ))}
          </div>

          <button className="btn-gold paywall-cta" onClick={onClose}>
            {t('pay.keepPlaying')}
          </button>

          {note && <p className="paywall-note">{note}</p>}

          <div className="paywall-foot">
            {testMode ? (
              <>
                <span className="paywall-fine">{t('pay.testFree')}</span>
                <button className="linklike" onClick={turnOff}>
                  {t('pay.turnOff')}
                </button>
              </>
            ) : accounts && user ? (
              <button className="linklike" onClick={onSignOut}>
                {t('pay.signedInAs', { email: user.email })}
              </button>
            ) : native ? (
              <span className="paywall-fine">{t('pay.autoRenew', priced)}</span>
            ) : null}
            {legal}
          </div>
        </div>
      </div>
    )
  }

  if (accounts && user && confirming) {
    return (
      <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <div className="modal-box paywall">
          <button className="modal-x" onClick={onClose} aria-label={t('quiz.close')}>
            ✕
          </button>

          <div className="paywall-crown">⏳</div>
          <h3 className="paywall-title">{t('pay.confirmTitle')}</h3>
          <p className="paywall-reason">{t('pay.confirmBody')}</p>

          <button className="btn-gold paywall-cta" onClick={onClose}>
            {t('pay.keepPlaying')}
          </button>

          <div className="paywall-foot">
            <span className="paywall-fine">{t('pay.confirmWait', { email: user.email })}</span>
            {legal}
          </div>
        </div>
      </div>
    )
  }

  const go = async () => {
    setBusy(true)
    setNote('')
    try {
      const r = await onUpgrade()
      if (r?.redirected) return // leaving for Stripe
      if (r?.unlocked) finish(t('pay.unlockedDevice'))
      else if (r?.needAuth) setNote(t('pay.signInAgain'))
      else if (r?.offline) setNote(t('pay.offline'))
      else if (!r?.cancelled) {
        // No unlock and no reason given: say so, so the button never looks dead.
        setNote(t(native ? 'pay.purchaseIncomplete' : 'pay.notUnlocked'))
      }
    } catch {
      setNote(t('pay.checkoutFailed'))
    } finally {
      setBusy(false)
    }
  }

  // Native restore — no email; pulls from the signed-in App Store / Play account.
  const restoreNative = async () => {
    setBusy(true)
    setNote('')
    try {
      const ok = await onRestore()
      if (ok) finish(t('pay.restored'))
      else setNote(t('pay.noSubAccount'))
    } catch {
      setNote(t('pay.restoreFailed'))
    } finally {
      setBusy(false)
    }
  }

  // Sign-in (accounts) or restore (static) — both submit an email.
  const submitEmail = async (e) => {
    e.preventDefault()
    setBusy(true)
    setNote('')
    try {
      if (accounts) {
        // 'upgrade': the offer comes back, ready to pay, once the link signs them in.
        const r = await onSignIn(email, 'upgrade')
        setNote(t(r?.ok ? 'pay.checkEmail' : r?.rateLimited ? 'pay.linkJustSent' : 'pay.linkFailed'))
      } else {
        const ok = await onRestore(email)
        if (ok) finish(t('pay.welcomeRestored'))
        else setNote(t('pay.noSubEmail'))
      }
    } catch {
      setNote(t('pay.wrong'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box paywall">
        <button className="modal-x" onClick={onClose} aria-label={t('quiz.close')}>
          ✕
        </button>

        <div className="paywall-crown">👑</div>
        <h3 className="paywall-title">{t('pay.title')}</h3>
        <p className="paywall-reason">{reason || t('pay.reasonFallback')}</p>

        <div className="paywall-price">
          <span className="paywall-amount">{price}</span>
          <span className="paywall-per">/ {period}</span>
        </div>
        {launchNote && <p className="paywall-launch">✦ {launchNote}</p>}

        <div className="paywall-compare" role="table" aria-label={t('pay.compare')}>
          <div className="pc-row pc-head" role="row">
            <span role="columnheader" />
            <span role="columnheader">{t('pay.free')}</span>
            <span role="columnheader" className="pc-prem">{t('pay.premium')}</span>
          </div>
          {PLAN_COMPARE.map((r) => (
            <div className="pc-row" role="row" key={r.key}>
              <span className="pc-feat" role="cell">{t(`plan.${r.key}`)}</span>
              <span className={`pc-cell ${r.free ? 'yes' : 'no'}`} role="cell">{r.free ? '✓' : '—'}</span>
              <span className={`pc-cell pc-prem ${r.prem ? 'yes' : 'no'}`} role="cell">{r.prem ? '✓' : '—'}</span>
            </div>
          ))}
        </div>

        {/* primary action: sign-in form (server checkout, signed out) OR the pay button */}
        {needAccount && !user ? (
          <form className="restore-form paywall-cta" onSubmit={submitEmail}>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder={t('pay.emailMagic')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={busy}
              autoFocus
            />
            <button type="submit" className="btn-gold" disabled={busy}>
              {busy ? '…' : t('pay.sendLink')}
            </button>
          </form>
        ) : (
          <button className="btn-gold pulse paywall-cta" onClick={go} disabled={busy}>
            {busy ? t('pay.oneMoment') : t(payLabel, priced)}
          </button>
        )}

        <button className="btn-ghost paywall-free" onClick={onClose} disabled={busy}>
          {t('pay.continueFree')}
        </button>

        {note && <p className="paywall-note">{note}</p>}

        <div className="paywall-foot">
          {accounts ? (
            user ? (
              <button className="linklike" onClick={onSignOut} disabled={busy}>
                {t('pay.signedInAs', { email: user.email })}
              </button>
            ) : (
              <>
                {needAccount && <span className="paywall-fine">{t('pay.accountNote')}</span>}
                <span className="paywall-fine">
                  {rich(needAccount ? 'pay.orPassword' : 'pay.acctOptional', {
                    up: (s) => (
                      <button type="button" className="linklike" onClick={() => onAuth('signup', needAccount ? 'upgrade' : 'signin')} disabled={busy}>
                        {s}
                      </button>
                    ),
                    in: (s) => (
                      <button type="button" className="linklike" onClick={() => onAuth('signin', needAccount ? 'upgrade' : 'signin')} disabled={busy}>
                        {s}
                      </button>
                    ),
                  })}
                </span>
              </>
            )
          ) : native ? (
            <button className="linklike" onClick={restoreNative} disabled={busy}>
              {t('pay.restorePurchases')}
            </button>
          ) : !canRestoreByEmail() ? null : showRestore ? (
            <form className="restore-form" onSubmit={submitEmail}>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t('pay.emailCheckout')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={busy}
                autoFocus
              />
              <button type="submit" className="btn-ghost" disabled={busy}>
                {busy ? '…' : t('pay.restore')}
              </button>
            </form>
          ) : (
            <button className="linklike" onClick={() => setShowRestore(true)} disabled={busy}>
              {t('pay.alreadySub')}
            </button>
          )}
          <span className="paywall-fine">
            {testMode ? t('pay.testNote') : native ? t('pay.autoRenew', priced) : t('pay.cancelAnytime')}
          </span>
          {legal}
        </div>
      </div>
    </div>
  )
}
