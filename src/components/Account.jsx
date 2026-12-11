import { useEffect, useRef, useState } from 'react'
import { MIN_PASSWORD } from '../lib/account'
import { useI18n } from '../i18n'

// "Sign up" and "Sign in": one window, two tabs (accounts mode only).
//   Sign up — email and a password make the account. Where the project confirms
//             new addresses, a link is emailed first and the window says so.
//   Sign in — email and password; or, for a forgotten password, an emailed
//             sign-in link (the profile menu then sets a new password).
// `intent` is 'upgrade' when the player was on the way to pay: it is remembered
// across an emailed link, and the app brings the Premium offer back afterwards.
// onSignUp / onSignIn / onLink answer as the functions in src/lib/account.js do;
// onDone() is called once the player is signed in (the app then says so itself).
export default function Account({ tab: firstTab = 'signin', intent = 'signin', onSignUp, onSignIn, onLink, onDone, onClose }) {
  const { t, rich } = useI18n()
  const base = import.meta.env.BASE_URL || '/'
  const [tab, setTab] = useState(firstTab === 'signup' ? 'signup' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null) // what went wrong, in words
  const [sent, setSent] = useState(null) // 'confirm' | 'link': an email is on its way to `email`
  const emailRef = useRef(null)
  const signUp = tab === 'signup'

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const say = (key, vars) => setNote(t(key, vars))
  // The few things that can go wrong each have their own words; anything else gets the general line.
  const sayIssue = (issue) => {
    if (issue === 'offline') return say('pay.offline')
    if (issue === 'session') return say('pay.signInAgain')
    if (['weak', 'invalid', 'unconfirmed', 'exists', 'rate', 'mail', 'email', 'closed'].includes(issue)) return say(`acct.err.${issue}`)
    return say('pay.wrong')
  }
  const pick = (next) => {
    if (busy || next === tab) return
    setTab(next)
    setNote(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (signUp && password.length < MIN_PASSWORD) return say('acct.err.short', { n: MIN_PASSWORD })
    setBusy(true)
    setNote(null)
    try {
      if (signUp) {
        const r = await onSignUp(email, password, intent)
        if (r?.signedIn) onDone()
        else if (r?.confirm) setSent('confirm')
        else if (r?.issue === 'exists') {
          setTab('signin') // the address has an account: this is the form they want
          sayIssue('exists')
        } else sayIssue(r?.issue)
      } else {
        const r = await onSignIn(email, password)
        if (r?.ok) onDone()
        else sayIssue(r?.issue)
      }
    } catch {
      say('pay.wrong')
    } finally {
      setBusy(false)
    }
  }

  // Forgotten password: email a sign-in link to the address in the form.
  const sendLink = async () => {
    if (busy) return
    if (!emailRef.current?.reportValidity()) return // empty or malformed: the browser says so at the field
    setBusy(true)
    setNote(null)
    try {
      const r = await onLink(email, intent)
      if (r?.ok) setSent('link')
      else say(r?.rateLimited ? 'pay.linkJustSent' : 'pay.linkFailed')
    } catch {
      say('pay.wrong')
    } finally {
      setBusy(false)
    }
  }

  const shell = (children) => (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box account" role="dialog" aria-modal="true" aria-labelledby="acct-title">
        <button className="modal-x" onClick={onClose} aria-label={t('quiz.close')}>
          ✕
        </button>
        {children}
      </div>
    </div>
  )

  if (sent) {
    return shell(
      <>
        <div className="acct-mark" aria-hidden="true">✉️</div>
        <h3 className="acct-title" id="acct-title">{t('acct.sentTitle')}</h3>
        <p className="acct-sub">{rich(sent === 'confirm' ? 'acct.confirmSent' : 'acct.linkSent', { b: (s) => <b>{s}</b> }, { email: email.trim() })}</p>
        <button className="btn-gold acct-go" onClick={onClose}>{t('acct.ok')}</button>
      </>,
    )
  }

  return shell(
    <>
      <div className="acct-tabs" role="group" aria-label={t('acct.group')}>
        <button type="button" aria-pressed={signUp} className={signUp ? 'on' : ''} onClick={() => pick('signup')}>
          {t('acct.signUp')}
        </button>
        <button type="button" aria-pressed={!signUp} className={signUp ? '' : 'on'} onClick={() => pick('signin')}>
          {t('acct.signIn')}
        </button>
      </div>

      <h3 className="acct-title" id="acct-title">{t(signUp ? 'acct.titleUp' : 'acct.titleIn')}</h3>
      <p className="acct-sub">{t(intent === 'upgrade' ? 'acct.subUpgrade' : signUp ? 'acct.subUp' : 'acct.subIn')}</p>

      <form className="acct-form" onSubmit={submit}>
        <div className="acct-field">
          <label htmlFor="acct-email">{t('acct.email')}</label>
          <input
            id="acct-email"
            ref={emailRef}
            type="email"
            name="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={busy}
            autoFocus
          />
        </div>
        <div className="acct-field">
          <label htmlFor="acct-password">{signUp ? t('acct.passwordNew', { n: MIN_PASSWORD }) : t('acct.password')}</label>
          <span className="acct-pass">
            <input
              id="acct-password"
              type={show ? 'text' : 'password'}
              name="password"
              autoComplete={signUp ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={busy}
            />
            <button type="button" className="acct-eye" onClick={() => setShow((v) => !v)}>
              {t(show ? 'acct.hide' : 'acct.show')}
            </button>
          </span>
        </div>

        <button type="submit" className="btn-gold acct-go" disabled={busy}>
          {busy ? t('pay.oneMoment') : t(signUp ? 'acct.create' : 'acct.signIn')}
        </button>
      </form>

      {note && <p className="acct-note" role="status">{note}</p>}

      <div className="acct-foot">
        {signUp ? (
          <span className="acct-fine">
            {rich('acct.agree', {
              terms: (s) => <a href={`${base}terms.html`} target="_blank" rel="noopener">{s}</a>,
              privacy: (s) => <a href={`${base}privacy.html`} target="_blank" rel="noopener">{s}</a>,
            })}
          </span>
        ) : (
          <span className="acct-fine">
            {t('acct.forgot')}{' '}
            <button type="button" className="linklike" onClick={sendLink} disabled={busy}>
              {t('acct.sendLink')}
            </button>
          </span>
        )}
        <span className="acct-fine">
          {rich(signUp ? 'acct.haveOne' : 'acct.newHere', {
            a: (s) => (
              <button type="button" className="linklike" onClick={() => pick(signUp ? 'signin' : 'signup')} disabled={busy}>
                {s}
              </button>
            ),
          })}
        </span>
      </div>
    </>,
  )
}
