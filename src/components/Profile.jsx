import { useState } from 'react'
import LangPicker from './LangPicker'
import { BILLING, canRestoreByEmail, displayPrice } from '../lib/premium'
import { MIN_PASSWORD } from '../lib/account'
import { useI18n } from '../i18n'

// Account / profile dropdown opened from the top-right avatar.
//  accounts mode → "Sign up" and "Sign in" open the account window (onAuth);
//                  once signed in: the address, sign-out, and a new password.
//  static mode   → "sign in" restores Premium by the checkout email (restore);
//                  hidden when only a Payment Link is set up, as nothing can then
//                  look a subscription up by email.
// On the free plan the gold button is "Pay now" where a real payment is set up
// (payBy 'link' or 'server'); otherwise it opens the Premium offer.
// The display name is a lightweight local profile (localStorage), no backend needed.
// The language choice sits here too (and on the first screen).
export default function Profile({ name, onName, premium, mode, payBy, paying, user, overall, onUpgrade, onPayNow, onAuth, onSetPassword, onSignOut, onRestore, onClose }) {
  const { t, tOr, rich } = useI18n()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState(null) // signed in: null, or the new password being typed
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const accounts = mode === 'accounts'
  const noRestore = mode === 'static' && !canRestoreByEmail()
  const canPay = payBy === 'link' || payBy === 'server'
  const priced = { price: displayPrice(), period: tOr(`pay.period.${BILLING.period}`, BILLING.period) }

  // static mode: restore Premium by the email used at checkout
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setNote('')
    try {
      const ok = await onRestore(email)
      setNote(t(ok ? 'pay.welcomeRestored' : 'profile.noSub'))
    } catch {
      setNote(t('profile.wrong'))
    } finally {
      setBusy(false)
    }
  }

  // accounts mode, signed in: a new password for the account
  const ISSUE = { weak: 'acct.err.weak', same: 'acct.err.same', rate: 'acct.err.rate', session: 'pay.signInAgain', offline: 'pay.offline' }
  const savePassword = async (e) => {
    e.preventDefault()
    if (pw.length < MIN_PASSWORD) return setNote(t('acct.err.short', { n: MIN_PASSWORD }))
    setBusy(true)
    setNote('')
    try {
      const r = await onSetPassword(pw)
      if (r?.ok) setPw(null)
      setNote(t(r?.ok ? 'profile.passwordSaved' : ISSUE[r?.issue] || 'profile.wrong'))
    } catch {
      setNote(t('profile.wrong'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="profile-menu" role="dialog" aria-label={t('nav.profile')}>
      <div className="profile-head">
        <span className="profile-ava">{name ? name.trim()[0].toUpperCase() : '🪔'}</span>
        <div className="profile-id">
          <input
            className="profile-name"
            value={name}
            onChange={(e) => onName(e.target.value)}
            placeholder={t('profile.namePh')}
            maxLength={24}
            aria-label={t('profile.nameAria')}
          />
          <span className="profile-status">{premium ? `👑 ${t('profile.member')}` : t('profile.free')}</span>
        </div>
      </div>

      <div className="profile-stats">
        <div><b>{overall.decksPlayed}</b><span>{t('profile.decks')}</span></div>
        <div><b>{overall.quizzes}</b><span>{t('profile.quizzes')}</span></div>
        <div><b>{overall.quizzes ? `${overall.accuracy}%` : '—'}</b><span>{t('profile.accuracy')}</span></div>
        <div><b>{overall.streak}</b><span>{t('profile.streak')}</span></div>
      </div>

      <div className="profile-lang">
        <span className="profile-fine">{t('lang.label')}</span>
        <LangPicker />
      </div>

      {!premium &&
        (canPay ? (
          <button className="btn-gold profile-prem" onClick={() => { onClose(); onPayNow() }} disabled={paying}>♛ {t('acct.payNow', priced)}</button>
        ) : (
          <button className="btn-gold profile-prem" onClick={() => { onClose(); onUpgrade() }}>♛ {t('premium.go')}</button>
        ))}

      {noRestore ? null : (
      <div className="profile-acct">
        {accounts && user ? (
          <>
            <span className="profile-fine">{rich('profile.signedInAs', { b: (s) => <b>{s}</b> }, { email: user.email })}</span>
            {pw === null ? (
              <div className="profile-btns">
                <button className="btn-ghost" onClick={onSignOut}>{t('profile.signOut')}</button>
                <button className="linklike" onClick={() => { setPw(''); setNote('') }}>{t('profile.setPassword')}</button>
              </div>
            ) : (
              <form className="profile-row" onSubmit={savePassword}>
                <input
                  type="password"
                  name="new-password"
                  autoComplete="new-password"
                  placeholder={t('acct.passwordNew', { n: MIN_PASSWORD })}
                  aria-label={t('acct.passwordNew', { n: MIN_PASSWORD })}
                  value={pw}
                  onChange={(e) => setPw(e.target.value)}
                  required
                  disabled={busy}
                  autoFocus
                />
                <button className="btn-gold" type="submit" disabled={busy}>{busy ? '…' : t('profile.save')}</button>
              </form>
            )}
            {note && <span className="profile-note">{note}</span>}
          </>
        ) : accounts ? (
          <>
            <span className="profile-fine">{t('profile.acctNote')}</span>
            <div className="profile-btns">
              <button className="btn-gold" onClick={() => { onClose(); onAuth('signup') }}>{t('acct.signUp')}</button>
              <button className="btn-ghost" onClick={() => { onClose(); onAuth('signin') }}>{t('acct.signIn')}</button>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <span className="profile-fine">{t('profile.signInRestore')}</span>
            <div className="profile-row">
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={busy}
              />
              <button className="btn-gold" type="submit" disabled={busy}>{busy ? '…' : t('profile.signIn')}</button>
            </div>
            {note && <span className="profile-note">{note}</span>}
          </form>
        )}
      </div>
      )}
    </div>
  )
}
