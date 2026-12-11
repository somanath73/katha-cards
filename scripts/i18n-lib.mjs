// Shared helpers for the translation scripts (i18n-source, build-i18n, validate-i18n).
//
// The English files under public/data/<deck>/ stay the single source of truth for
// structure: card order, type, emblem, picture, question order, option order and
// the answer index. A language adds only text, in files of its own:
//
//   public/data/<deck>/i18n/<lang>/cards.json               card titles, sub-titles, blurbs, type labels
//   public/data/<deck>/i18n/<lang>/questions/<cardId>.json  question, four options, explanation
//
// Every translated item carries "h": a short hash of the English text it was made
// from. If the English is edited later (a question replaced, its options changed)
// the hash no longer matches, validate-i18n.mjs reports the item as stale, and the
// app falls back to English for it instead of showing options in the wrong order.
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = join(dirname(fileURLToPath(import.meta.url)), '..')
export const dataDir = (deck) => join(root, 'public', 'data', deck)
export const draftDir = (lang, deck) => join(root, '.content', '_i18n', lang, deck)
export const srcDir = (deck) => join(root, '.content', '_i18n', 'src', deck)
// Shared question drafts: some questions of many cards in one file (see i18n-source.mjs).
export const PART_FILE = /^(first3|daily)-\d+\.txt$/

// Languages the app offers besides English. `script` is the Unicode block the
// text must be written in; `digits` are that script's own numerals, which the
// app does not use (dates and figures stay in 0-9, as newspapers print them).
export const LANGS = {
  te: { name: 'Telugu', scriptName: 'Telugu', script: /[ఀ-౿]/, scriptG: /[ఀ-౿]/g, digits: /[౦-౯]/ },
  hi: { name: 'Hindi', scriptName: 'Devanagari', script: /[ऀ-ॿ]/, scriptG: /[ऀ-ॿ]/g, digits: /[०-९]/ },
}

// Other Indian scripts: a stray character from one of these means a mix-up.
const OTHER_SCRIPTS = {
  Devanagari: /[ऀ-ॿ]/,
  Bengali: /[ঀ-৿]/,
  Gurmukhi: /[਀-੿]/,
  Gujarati: /[઀-૿]/,
  Odia: /[଀-୿]/,
  Tamil: /[஀-௿]/,
  Telugu: /[ఀ-౿]/,
  Kannada: /[ಀ-೿]/,
  Malayalam: /[ഀ-ൿ]/,
}

// FNV-1a, 32 bit, as 8 hex digits. The app computes the same value (src/i18n/data.js).
export function hash(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}
export const cardHash = (c) => hash([c.title, c.subtitle, c.description].join('\u0001'))
export const questionHash = (q) => hash([q.q, ...q.options, q.explanation].join('\u0001'))

export const readJSON = (file) => JSON.parse(readFileSync(file, 'utf8'))
export const readDeck = (deck) => readJSON(join(dataDir(deck), 'cards.json'))
export const readBank = (deck, cardId) => {
  const f = join(dataDir(deck), 'questions', `${cardId}.json`)
  return existsSync(f) ? readJSON(f) : null
}
export const allDecks = () =>
  readdirSync(join(root, 'public', 'data'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, 'public', 'data', d.name, 'cards.json')))
    .map((d) => d.name)

// The five card types most decks share. Their labels are part of the app's own
// text (src/i18n/*.js); a deck with its own `types` translates them in its draft.
export const DEFAULT_TYPES = { character: 'characters', event: 'events', place: 'places', artifact: 'artifacts', concept: 'concepts' }

const clean = (s) => s.replace(/\s+/g, ' ').trim()

// --- drafts -----------------------------------------------------------------
// Card text: .content/_i18n/<lang>/<deck>/cards*.txt (several part files are read in name order)
//
//   @types                      only for a deck with its own card types
//   step: దశలు | దశ             key: filter-chip label | word printed on the card
//   @card sankalpa
//   T: title
//   S: sub-title
//   D: description
export function parseCardsDraft(text) {
  const out = { types: {}, cards: {}, errors: [] }
  let mode = null
  let cur = null
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.startsWith('//')) return
    if (/^@types\b/.test(line)) {
      mode = 'types'
      return
    }
    if (/^@deck\b/.test(line)) {
      mode = null
      return
    }
    const card = line.match(/^@card\s+([a-z0-9-]+)/)
    if (card) {
      mode = 'card'
      if (out.cards[card[1]]) out.errors.push(`line ${i + 1}: card ${card[1]} appears twice`)
      cur = out.cards[card[1]] = {}
      return
    }
    if (mode === 'types') {
      const m = line.match(/^([a-z0-9-]+):\s*(.+?)\s*\|\s*(.+)$/)
      if (!m) out.errors.push(`line ${i + 1}: a type line is "key: chip label | card tag" → "${line.slice(0, 60)}"`)
      else out.types[m[1]] = { chip: clean(m[2]), tag: clean(m[3]) }
      return
    }
    const f = line.match(/^([TSD]):\s*(.*)$/)
    if (mode === 'card' && f) {
      const key = { T: 'title', S: 'subtitle', D: 'description' }[f[1]]
      if (cur[key] !== undefined) out.errors.push(`line ${i + 1}: second ${f[1]}: for one card`)
      cur[key] = clean(f[2])
      return
    }
    out.errors.push(`line ${i + 1}: not a recognised line → "${line.slice(0, 60)}"`)
  })
  return out
}

// Questions: .content/_i18n/<lang>/<deck>/<cardId>.txt, 30 blocks in the English order
//
//   # arjuna-q01
//   Q: question
//   1: first option      the four options stay in the order of the English file
//   2: …
//   3: …
//   4: …
//   E: explanation
export function parseQuestionsDraft(text) {
  const blocks = []
  const errors = []
  let cur = null
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.startsWith('//')) return
    const head = line.match(/^#\s*([a-z0-9-]+-q\d\d)\b/)
    if (head) {
      cur = { id: head[1], q: null, options: [null, null, null, null], explanation: null, line: i + 1 }
      blocks.push(cur)
      return
    }
    const f = line.match(/^([Q1234E]):\s*(.*)$/)
    if (!f || !cur) {
      errors.push(`line ${i + 1}: not a recognised line → "${line.slice(0, 60)}"`)
      return
    }
    const v = clean(f[2])
    if (f[1] === 'Q') {
      if (cur.q !== null) errors.push(`line ${i + 1}: second Q: in ${cur.id}`)
      cur.q = v
    } else if (f[1] === 'E') {
      if (cur.explanation !== null) errors.push(`line ${i + 1}: second E: in ${cur.id}`)
      cur.explanation = v
    } else {
      const k = Number(f[1]) - 1
      if (cur.options[k] !== null) errors.push(`line ${i + 1}: option ${f[1]} twice in ${cur.id}`)
      cur.options[k] = v
    }
  })
  return { blocks, errors }
}

// --- text checks --------------------------------------------------------------
const LATIN = /[A-Za-z]/g
const numbers = (s) => (s.match(/\d+(?:[.,]\d+)*/g) || []).map((n) => n.replace(/,/g, ''))

// Checks one translated text against its English source.
//   kind 'long'  (description, question, explanation): must be mostly in the script
//   kind 'short' (title, sub-title, option, label): may be a number or an acronym
// Returns { errors: [], warnings: [] } of short messages.
export function checkText(lang, kind, en, tr) {
  const L = LANGS[lang]
  const errors = []
  const warnings = []
  if (typeof tr !== 'string' || !tr.trim()) return { errors: ['empty'], warnings }
  if (tr !== tr.trim() || /\s{2,}/.test(tr)) errors.push('stray spaces')
  if (/[\u0000-\u001f�]/.test(tr)) errors.push('control or broken character')
  for (const [name, re] of Object.entries(OTHER_SCRIPTS)) {
    if (name !== L.scriptName && re.test(tr)) errors.push(`${name} letters in a ${L.name} text`)
  }
  if (L.digits.test(tr)) errors.push(`${L.name} numerals (write 0-9)`)
  const inScript = (tr.match(L.scriptG) || []).length
  const latin = (tr.match(LATIN) || []).length
  const enHasLetters = /[A-Za-z]/.test(en)
  if (enHasLetters) {
    if (kind === 'long') {
      if (!inScript) errors.push('not translated (no letters of the script)')
      else if (inScript / (inScript + latin) < 0.6) errors.push('mostly Latin letters')
    } else if (!inScript) warnings.push('left in Latin letters')
  }
  if (enHasLetters && tr === en) warnings.push('same as the English')
  // Every figure of the English (years, counts) should still be there.
  const have = numbers(tr)
  const lost = numbers(en).filter((n) => !have.includes(n))
  if (lost.length) warnings.push(`figure not found: ${[...new Set(lost)].join(', ')}`)
  return { errors, warnings }
}
