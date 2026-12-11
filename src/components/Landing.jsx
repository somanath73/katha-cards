import { useEffect, useMemo, useRef, useState } from 'react'
import Emblem from './Emblem'
import Profile from './Profile'
import SoundToggle from './SoundToggle'
import LangPicker from './LangPicker'
import { CATEGORIES } from '../data/categories'
import { paletteFor } from '../data/palettes'
import { sfx } from '../lib/sound'
import { useI18n } from '../i18n'

const NAME_KEY = 'katha-name-v1'
const loadName = () => {
  try {
    return localStorage.getItem(NAME_KEY) || ''
  } catch {
    return ''
  }
}

const base = import.meta.env.BASE_URL
const cover = (id) => `${base}covers/${id}.webp`

// Per-deck editorial metadata: category group (for the filter chips) and a
// representative difficulty label. The completion % shown on each tile is REAL —
// it comes from saved progress (deckPct), not from here.
// Group and difficulty are keys here; the words shown come from the language
// files ('group.<name>', 'diff.<easy|medium|hard>').
const META = {
  mahabharat: { group: 'Mythology', diff: 'Hard' },
  mythology: { group: 'Mythology', diff: 'Hard' },
  'kings-kingdoms': { group: 'History', diff: 'Medium' },
  'freedom-struggle': { group: 'History', diff: 'Medium' },
  'indian-politics': { group: 'Society', diff: 'Easy' },
  'indian-cinema': { group: 'Culture', diff: 'Easy' },
  ramayana: { group: 'Mythology', diff: 'Medium' },
  monuments: { group: 'History', diff: 'Medium' },
  science: { group: 'Society', diff: 'Easy' },
  temples: { group: 'Faith', diff: 'Medium' },
  'pooja-vidhi': { group: 'Faith', diff: 'Medium' },
  poojas: { group: 'Faith', diff: 'Easy' },
  'traditional-foods': { group: 'Culture', diff: 'Easy' },
  festivals: { group: 'Culture', diff: 'Easy' },
  'andhra-politics': { group: 'Society', diff: 'Medium' },
  'financial-scams': { group: 'Society', diff: 'Medium' },
}
const GROUPS = ['All', 'Mythology', 'History', 'Faith', 'Society', 'Culture']
const FAN_ORDER = ['kings-kingdoms', 'mahabharat', 'mythology', 'freedom-struggle', 'indian-politics', 'indian-cinema']

const I = {
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.3-4.3',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
  chevL: 'm15 18-6-6 6-6',
  chevR: 'm9 18 6-6-6-6',
  play: 'M6 4v16l13-8z',
  bolt: 'M13 2 3 14h7l-1 8 10-12h-7z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
}
const Ic = ({ d, fill }) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

export default function Landing({ onEnter, premium, onUpgrade, onDaily, progress, mode, payBy, paying, user, onAuth, onPayNow, onSetPassword, signOut, restore }) {
  const { t, rich, deckText, lang } = useI18n()
  const [active, setActive] = useState(2) // Mythology centered, as in the design
  const [group, setGroup] = useState('All')
  const [q, setQ] = useState('')
  const [shaking, setShaking] = useState(null)
  const [menu, setMenu] = useState(false)
  const [name, setName] = useState(loadName)
  const acctRef = useRef(null)

  const saveName = (v) => {
    setName(v)
    try {
      localStorage.setItem(NAME_KEY, v)
    } catch {
      /* ignore */
    }
  }

  // close the profile menu on outside click / Escape
  useEffect(() => {
    if (!menu) return
    const onDown = (e) => acctRef.current && !acctRef.current.contains(e.target) && setMenu(false)
    const onKey = (e) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  const live = CATEGORIES.filter((c) => c.live)
  const fan = FAN_ORDER.map((id) => CATEGORIES.find((c) => c.id === id)).filter(Boolean)
  const trending = CATEGORIES.find((c) => c.id === 'mythology')

  // Real profile stats (from saved progress) drive the streak, continue bar and stat cards.
  const ov = progress?.overall || { decksPlayed: 0, quizzes: 0, accuracy: 0, streak: 0, longest: 0, lastDeck: null }
  const resume = CATEGORIES.find((c) => c.id === ov.lastDeck) || live[0]
  const resumePct = progress?.deckPct ? progress.deckPct(resume?.id) : 0

  const pick = (cat) => {
    if (!cat) return
    if (cat.live) {
      sfx('open')
      onEnter(cat)
    } else {
      sfx('locked')
      setShaking(cat.id)
      setTimeout(() => setShaking(null), 500)
    }
  }

  const scrollToDecks = () => document.getElementById('decks')?.scrollIntoView({ behavior: 'smooth' })

  // "Sign up", "Sign in" and "Pay now" live in the profile menu (top right) and in
  // the Premium window, not on this screen itself.

  // A search finds a deck by its name or tagline in the chosen language or in English.
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return CATEGORIES.filter((c) => {
      const m = META[c.id] || {}
      const okGroup = group === 'All' || m.group === group
      const d = deckText(c)
      const okQ = !needle || `${d.name} ${d.tagline} ${c.name} ${c.tagline}`.toLowerCase().includes(needle)
      return okGroup && okQ
    })
    // deckText changes with the language
  }, [group, q, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  const move = (delta) => {
    sfx('nav')
    setActive((a) => (a + delta + fan.length) % fan.length)
  }

  return (
    <div className="home">
      {/* ---------------- top nav ---------------- */}
      <header className="nav">
        <div className="nav-brand">
          <span className="nav-mark"><Emblem name="chakra" /></span>
          <span className="nav-brand-txt">
            <span className="nav-logo">KATHA <b>CARDS</b></span>
            <span className="nav-tag">{t('nav.tagline')}</span>
          </span>
        </div>
        <nav className="nav-links">
          <a className="on">{t('nav.home')}</a>
          <a onClick={scrollToDecks}>{t('nav.decks')}</a>
          <a onClick={() => { sfx('open'); onDaily?.() }}>{t('nav.daily')}</a>
          <span className="nav-streak" title={t('nav.streakTitle')}>
            🔥 {ov.streak > 0 ? t(ov.streak === 1 ? 'nav.streak.one' : 'nav.streak.other', { n: ov.streak }) : t('nav.streakStart')}
          </span>
          <a className="nav-prem" onClick={() => onUpgrade()}>
            {premium ? '👑' : '♛'} {t('nav.premium')}
          </a>
        </nav>
        <div className="nav-right">
          <label className="nav-search">
            <Ic d={I.search} />
            <input placeholder={t('nav.search')} value={q} onChange={(e) => setQ(e.target.value)} />
            <kbd>⌘K</kbd>
          </label>
          <SoundToggle />
          <button className="nav-icon" aria-label={t('nav.notifications')}><Ic d={I.bell} /></button>
          <div className="nav-acct" ref={acctRef}>
            <button className="nav-ava" aria-label={t('nav.profile')} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              <span>{name ? name.trim()[0].toUpperCase() : '🪔'}</span>
            </button>
            {menu && (
              <Profile
                name={name}
                onName={saveName}
                premium={premium}
                mode={mode}
                payBy={payBy}
                paying={paying}
                user={user}
                overall={ov}
                onUpgrade={onUpgrade}
                onPayNow={onPayNow}
                onAuth={onAuth}
                onSetPassword={onSetPassword}
                onSignOut={signOut}
                onRestore={restore}
                onClose={() => setMenu(false)}
              />
            )}
          </div>
        </div>
      </header>

      {/* ---------------- hero ---------------- */}
      <section className="hero2">
        <div className="hero2-left">
          {/* The language choice comes first, so it is seen before any English text. */}
          <LangPicker className="hero2-lang" />
          <span className="hero-badge">✦ {t('hero.badge')}</span>
          <h1 className="hero2-title">Katha <span>Cards</span></h1>
          <p className="hero2-sub">{t('hero.sub')}</p>
          <div className="hero2-cta">
            <button className="btn-gold" onClick={() => pick(live[0])}><Ic d={I.bolt} fill /> {t('hero.start')}</button>
            <button className="btn-ghost big" onClick={scrollToDecks}><Ic d={I.grid} /> {t('hero.explore')}</button>
          </div>
        </div>

        <div className="hero2-right">
          <div className="fan">
            {fan.map((c, i) => {
              const off = i - active
              const abs = Math.abs(off)
              const pal = paletteFor(c.palette)
              const deckName = deckText(c).name
              return (
                <button
                  key={c.id}
                  className={`fan-card ${off === 0 ? 'is-active' : ''}`}
                  style={{
                    transform: `translateX(-50%) translateX(${off * 50}%) translateY(${off === 0 ? -14 : abs * 18}px) rotate(${off * 7}deg) scale(${off === 0 ? 1.08 : 1 - abs * 0.1})`,
                    zIndex: 20 - abs,
                    '--accent': pal.accent,
                    '--glow': pal.glow,
                  }}
                  onClick={() => { if (off === 0) pick(c); else { sfx('nav'); setActive(i) } }}
                  aria-label={deckName}
                >
                  <img src={cover(c.id)} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.opacity = 0)} />
                  <span className="fan-emblem"><Emblem name={c.emblem} /></span>
                  <span className="fan-name">{deckName}</span>
                </button>
              )
            })}
          </div>

          <div className="fan-ctrl">
            <button onClick={() => move(-1)} aria-label={t('hero.prev')}><Ic d={I.chevL} /></button>
            <div className="dots">{fan.map((_, i) => <i key={i} className={i === active ? 'on' : ''} onClick={() => { sfx('nav'); setActive(i) }} />)}</div>
            <button onClick={() => move(1)} aria-label={t('hero.next')}><Ic d={I.chevR} /></button>
          </div>
        </div>
      </section>

      {/* ---------------- continue + stats ---------------- */}
      <section className="cbar">
        <div className="cbar-resume">
          <span className="cbar-h">▣ {t('home.continue')}</span>
          <div className="cbar-deck">
            <img src={cover(resume.id)} alt="" />
            <div className="cbar-info">
              <b>{deckText(resume).name}</b>
              <span>{deckText(resume).tagline}</span>
              <div className="cbar-prog"><i style={{ width: `${resumePct}%` }} /></div>
            </div>
            <button className="btn-ghost" onClick={() => pick(resume)}>{ov.lastDeck ? `↺ ${t('home.resume')}` : `▶ ${t('home.start')}`}</button>
          </div>
        </div>
        <div className="cbar-stats">
          <Stat icon="🗂️" label={t('stat.decksPlayed')} value={`${ov.decksPlayed} / ${live.length}`} tint="#9b8cff" />
          <Stat icon="🏆" label={t('stat.quizzes')} value={String(ov.quizzes)} tint="#f6c453" />
          <Stat icon="🎯" label={t('stat.accuracy')} value={ov.quizzes ? `${ov.accuracy}%` : '—'} tint="#ff6b6b" />
          <Stat icon="🔥" label={t('stat.longest')} value={t(ov.longest === 1 ? 'stat.day' : 'stat.days', { n: ov.longest })} tint="#ffa24d" />
        </div>
      </section>

      {/* ---------------- decks ---------------- */}
      <section className="decks" id="decks">
        <aside className="trending">
          <h3><Ic d={I.bolt} fill /> {t('home.trending')}</h3>
          <button className="trend-card" onClick={() => pick(trending)} style={{ '--accent': paletteFor(trending.palette).accent }}>
            <img src={cover(trending.id)} alt="" />
            <span className="trend-rank">1</span>
            <div className="trend-body">
              <b>{deckText(trending).name}</b>
              <span>{deckText(trending).tagline}</span>
              <span className="trend-cta">{t('home.playNow')}</span>
            </div>
          </button>
        </aside>

        <div className="decks-main">
          <div className="decks-head">
            <h3>♛ {t('home.choose')}</h3>
            <div className="chips">
              {GROUPS.map((g) => (
                <button key={g} className={`chip ${group === g ? 'on' : ''}`} onClick={() => { sfx('tap'); setGroup(g) }}>{t(`group.${g}`)}</button>
              ))}
              <a className="view-all" onClick={scrollToDecks}>{t('home.viewAll')}</a>
            </div>
          </div>

          <div className="deckgrid">
            {visible.map((c) => {
              const pal = paletteFor(c.palette)
              const m = META[c.id] || {}
              const d = deckText(c)
              const diff = (m.diff || 'easy').toLowerCase()
              const pct = c.live && progress?.deckPct ? progress.deckPct(c.id) : 0
              return (
                <button
                  key={c.id}
                  className={`deckcard ${c.live ? '' : 'locked'} ${shaking === c.id ? 'shake' : ''}`}
                  style={{ '--accent': pal.accent, '--glow': pal.glow, '--c2': pal.c2 }}
                  onClick={() => pick(c)}
                >
                  <div className="deckcard-cover">
                    <img src={cover(c.id)} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.opacity = 0)} />
                    <span className="deckcard-emblem"><Emblem name={c.emblem} /></span>
                    <span className="deckcard-mark">🔖</span>
                    {!c.live && <span className="deckcard-soon">🔒 {t('deckcard.soon')}</span>}
                  </div>
                  <div className="deckcard-body">
                    <b className="deckcard-name">{d.name}</b>
                    <p className="deckcard-tag">{d.tagline}</p>
                    <div className="deckcard-foot">
                      <span className="deckcard-acc">{c.live ? (pct > 0 ? `◔ ${pct}%` : `✦ ${t('deckcard.new')}`) : ''}</span>
                      <span className="deckcard-count">{t('deckcard.count')}</span>
                      <span className={`deckcard-play ${c.live ? '' : 'off'}`}><Ic d={I.play} fill /></span>
                    </div>
                    <span className={`deckcard-diff diff-${diff}`}>{c.live ? t(`diff.${diff}`) : t('deckcard.comingSoon')}</span>
                  </div>
                </button>
              )
            })}
            {!visible.length && <p className="empty">{t('home.noDecks', { q })}</p>}
          </div>
        </div>
      </section>

      <footer className="foot">
        {premium ? (
          <span>👑 {t('foot.premium')}</span>
        ) : (
          <span>
            {rich('foot.free', { a: (s) => <button className="linklike" onClick={() => onUpgrade()}>{s}</button> })}
          </span>
        )}
      </footer>
    </div>
  )
}

function Stat({ icon, label, value, tint }) {
  return (
    <div className="stat">
      <span className="stat-icon" style={{ color: tint, background: `${tint}22` }}>{icon}</span>
      <div>
        <span className="stat-label">{label}</span>
        <b className="stat-value">{value}</b>
      </div>
    </div>
  )
}
