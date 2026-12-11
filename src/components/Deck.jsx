import { useEffect, useMemo, useState } from 'react'
import TarotCard from './TarotCard'
import QuizModal from './QuizModal'
import Credits from './Credits'
import SoundToggle from './SoundToggle'
import { withV } from '../lib/imgver'
import { sfx } from '../lib/sound'
import { useI18n } from '../i18n'
import { fetchDeckText, localizeCard } from '../i18n/data'

// The filter chips. Most decks file their cards under these five types; a deck
// can bring its own vocabulary instead (cards.json `types`: key → chip label).
// The words for the five shared types come from the language files
// ('type.<key>', and 'type.<key>.<deckId>' where a deck needs another word);
// a deck's own vocabulary is translated in its text file (i18n/<lang>/cards.json).
const DEFAULT_TYPES = { character: 'characters', event: 'events', place: 'places', artifact: 'artifacts', concept: 'concepts' }

export default function Deck({ category, progress, premium, onUpgrade, onBack }) {
  const { t, tOr, lang, deckText } = useI18n()
  const [deck, setDeck] = useState(null)
  // The deck's text in the chosen language: undefined while it is being fetched,
  // null when there is none (English, or a deck not translated yet).
  const [text, setText] = useState(lang === 'en' ? null : undefined)
  const [waiting, setWaiting] = useState(false)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(null)
  const [credits, setCredits] = useState(null)
  const [showCredits, setShowCredits] = useState(false)

  useEffect(() => {
    let dead = false
    fetch(`${import.meta.env.BASE_URL}data/${category.id}/credits.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!dead && Array.isArray(d) && d.length) setCredits(d)
      })
      .catch(() => {})
    return () => {
      dead = true
    }
  }, [category.id])

  useEffect(() => {
    let timer
    let dead = false
    const load = () =>
      fetch(`${import.meta.env.BASE_URL}data/${category.id}/cards.json`)
        .then((r) => {
          if (!r.ok) throw new Error('not ready')
          return r.json()
        })
        .then((d) => {
          if (!dead) setDeck(d)
        })
        .catch(() => {
          if (dead) return
          setWaiting(true)
          timer = setTimeout(load, 4000)
        })
    load()
    return () => {
      dead = true
      clearTimeout(timer)
    }
  }, [category.id])

  useEffect(() => {
    let dead = false
    setText(lang === 'en' ? null : undefined)
    if (lang !== 'en') {
      fetchDeckText(category.id, lang).then((d) => {
        if (!dead) setText(d)
      })
    }
    return () => {
      dead = true
    }
  }, [category.id, lang])

  // Cards are shown once both the deck and its text have arrived, so a Telugu
  // or Hindi player never sees the English flash by first.
  const ready = Boolean(deck) && text !== undefined
  const cards = useMemo(() => (ready ? (deck.cards || []).map((c) => localizeCard(c, text)) : []), [ready, deck, text])

  // The plural on a filter chip and the single word on a card, for a type key.
  const chipLabel = (key, english) =>
    text?.types?.[key] ?? (deck?.types ? english : tOr(`type.${key}.${category.id}`, tOr(`type.${key}`, english)))
  const tagLabel = (key) =>
    text?.typeTags?.[key] ?? (deck?.types ? key : tOr(`typeTag.${key}.${category.id}`, tOr(`typeTag.${key}`, key)))

  // Until the deck has loaded we cannot know its types, so only "All" shows.
  const chips = [
    ['all', t('type.all')],
    ...(ready ? Object.entries(deck.types || DEFAULT_TYPES).map(([key, english]) => [key, chipLabel(key, english)]) : []),
  ]
  // A search finds a card by its title in the chosen language or in English.
  const shown = useMemo(
    () =>
      cards.filter(
        (c) =>
          (filter === 'all' || c.type === filter) &&
          (query === '' || `${c.title} ${c.subtitle} ${c.titleEn || ''}`.toLowerCase().includes(query.toLowerCase())),
      ),
    [cards, filter, query],
  )
  const stats = progress.stats(cards.map((c) => c.id))
  // Card titles for the image-credits panel, in the chosen language.
  const titles = useMemo(
    () => (lang === 'en' ? null : Object.fromEntries(cards.map((c) => [c.id, c.title]))),
    [cards, lang],
  )

  return (
    <div className="deck">
      <header className="deck-head">
        <button className="btn-ghost" onClick={() => { sfx('nav'); onBack() }}>
          ← {t('deck.back')}
        </button>
        <div className="deck-title-wrap">
          <h2 className="deck-title">{deckText(category).name}</h2>
          <div className="deck-stats">
            <span>🃏 {t('deck.played', { n: stats.played, total: cards.length || '—' })}</span>
            <span>👑 {t('deck.mastered', { n: stats.mastered })}</span>
            <span>★ {stats.stars}</span>
          </div>
        </div>
        <input
          className="search"
          placeholder={t('deck.search')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <SoundToggle />
      </header>

      <div className="chips">
        {chips.map(([key, label]) => (
          <button key={key} className={`chip ${filter === key ? 'on' : ''}`} onClick={() => { sfx('tap'); setFilter(key) }}>
            {label}
          </button>
        ))}
        {credits && (
          <button className="chip credits-chip" onClick={() => setShowCredits(true)} title={t('deck.creditsTitle')}>
            ⓘ {t('deck.credits')}
          </button>
        )}
      </div>

      {!ready ? (
        <div className="forge">
          <div className="forge-spin" />
          <p>{t(waiting ? 'deck.forging' : 'deck.shuffling')}</p>
        </div>
      ) : (
        <div className="grid">
          {shown.map((c) => (
            <TarotCard
              key={c.id}
              card={c}
              typeLabel={tagLabel(c.type)}
              best={progress.bestFor(c.id)}
              imgSrc={c.image ? withV(`${import.meta.env.BASE_URL}data/${category.id}/${c.image}`) : null}
              onClick={() => { sfx('open'); setActive(c) }}
            />
          ))}
          {shown.length === 0 && <p className="empty">{t('deck.noCards')}</p>}
        </div>
      )}

      {active && (
        <QuizModal
          key={active.id}
          card={active}
          categoryId={category.id}
          progress={progress}
          premium={premium}
          onUpgrade={onUpgrade}
          onClose={() => setActive(null)}
        />
      )}

      {showCredits && credits && <Credits credits={credits} titles={titles} onClose={() => setShowCredits(false)} />}
    </div>
  )
}
