// Translated deck data. The English files stay as they are; a language adds text
// only, in files beside them that are fetched when that language is chosen:
//
//   data/<deck>/i18n/<lang>/cards.json               card titles, sub-titles, blurbs, type labels
//   data/<deck>/i18n/<lang>/questions/<cardId>.json  question, options, explanation
//
// Anything not translated yet (a whole deck, one card, one question) is simply
// shown in English. Every translated item carries "h", a hash of the English it
// was made from: if the English has changed since, the item is ignored, so a
// question is never shown with options in another order than its answer index.
// (scripts/i18n-lib.mjs computes the same hash; scripts/validate-i18n.mjs checks it.)
const base = import.meta.env.BASE_URL

function hash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}
const cardHash = (c) => hash([c.title, c.subtitle, c.description].join('\u0001'))
const questionHash = (q) => hash([q.q, ...q.options, q.explanation].join('\u0001'))

const cache = new Map()
// One fetch per file and visit; a missing file (not translated yet) resolves to null.
function getJSON(path) {
  if (!cache.has(path)) {
    cache.set(
      path,
      fetch(`${base}${path}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => {
          cache.delete(path) // offline or interrupted: ask again next time
          return null
        }),
    )
  }
  return cache.get(path)
}

// The deck's text overlay for a language, or null (English, or not translated).
export function fetchDeckText(deckId, lang) {
  if (lang === 'en') return Promise.resolve(null)
  return getJSON(`data/${deckId}/i18n/${lang}/cards.json`)
}

// A card with its text in the overlay's language. The English title stays on the
// card as `titleEn`, so a search typed in English still finds it.
export function localizeCard(card, overlay) {
  const t = overlay?.cards?.[card.id]
  if (!t || t.h !== cardHash(card)) return card
  return { ...card, title: t.title, subtitle: t.subtitle, description: t.description, titleEn: card.title }
}

// A card's translated questions as a Map: question id → { q, options, explanation, h }.
export async function fetchBankText(deckId, cardId, lang) {
  if (lang === 'en') return null
  const d = await getJSON(`data/${deckId}/i18n/${lang}/questions/${cardId}.json`)
  if (!d || !Array.isArray(d.questions)) return null
  return new Map(d.questions.map((q) => [q.id, q]))
}

// The question as it should be shown: translated when a translation made from
// this exact English text exists, else as it is. `answer` and `difficulty` always
// come from the English question.
export function localizeQuestion(q, bankText) {
  const t = bankText?.get(q.id)
  if (!t || !Array.isArray(t.options) || t.options.length !== q.options.length || t.h !== questionHash(q)) return q
  return { ...q, q: t.q, options: t.options, explanation: t.explanation }
}
