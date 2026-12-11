// Proves that every translated file lines up with its English file.
//
// Run:  node scripts/validate-i18n.mjs [deck] [te|hi] [--warnings]
//   no deck  → every deck under public/data
//   no lang  → Telugu and Hindi
//
// For each deck and language it checks the files under public/data/<deck>/i18n/<lang>/:
//   - cards.json: only known card ids; title, sub-title and description present,
//     not empty and written in the language's script; a deck's own card types all labelled
//   - questions/<cardId>.json: question ids of the English bank, each once and in its
//     order (a bank may hold only some of a card's questions: "partial"), four
//     different options each, nothing empty, the right script
//   - "h" of every item equals the hash of today's English text, so a translation
//     made from an older wording (stale) is found
// It prints one JSON report. "cards" and "banks" say how much is translated; what is
// missing is not an error (the app shows English for it). Exit code 1 when a file is
// invalid, stale or orphaned.
//
// Run:  node scripts/validate-i18n.mjs --app
//   checks the app's own text instead: src/i18n/te.js and hi.js against en.js.
//   Every English key must be translated, with the same {placeholders} and the
//   same <tags>, in the language's script; no key may exist that English lacks
//   (apart from deck names and per-deck type words); every deck in
//   src/data/categories.js must have a name and a tagline. Exit code 1 otherwise.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { LANGS, root, allDecks, dataDir, readDeck, readBank, readJSON, cardHash, questionHash, checkText } from './i18n-lib.mjs'

if (process.argv.includes('--app')) {
  process.exit(checkApp() ? 0 : 1)
}

function checkApp() {
  // The tables are plain object literals behind "export default"; reading them
  // this way works whatever module type package.json declares.
  const load = (name) => {
    const text = readFileSync(join(root, 'src', 'i18n', `${name}.js`), 'utf8')
    return new Function(text.replace(/export\s+default/, 'return '))()
  }
  const en = load('en')
  const deckIds = [...readFileSync(join(root, 'src', 'data', 'categories.js'), 'utf8').matchAll(/\bid:\s*'([^']+)'/g)].map((m) => m[1])
  const extra = /^(deck\.[a-z0-9-]+\.(name|tag)|(type|typeTag)\.[a-z]+\.[a-z0-9-]+)$/
  const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')
  const tags = (s) => [...s.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).sort().join(',')
  // Indic letters and digits by block; a text may only use its own language's.
  const blocks = { Devanagari: [0x0900, 0x097f], Bengali: [0x0980, 0x09ff], Gurmukhi: [0x0a00, 0x0a7f], Gujarati: [0x0a80, 0x0aff], Odia: [0x0b00, 0x0b7f], Tamil: [0x0b80, 0x0bff], Telugu: [0x0c00, 0x0c7f], Kannada: [0x0c80, 0x0cff], Malayalam: [0x0d00, 0x0d7f] }
  let ok = true
  for (const [lang, L] of Object.entries(LANGS)) {
    const t = load(lang)
    const errors = []
    const warnings = []
    for (const [key, source] of Object.entries(en)) {
      const tr = t[key]
      if (typeof tr !== 'string' || !tr.trim()) {
        errors.push(`${key}: not translated`)
        continue
      }
      if (holes(tr) !== holes(source)) errors.push(`${key}: placeholders differ ({${holes(source)}} in English, {${holes(tr)}} here)`)
      if (tags(tr) !== tags(source)) errors.push(`${key}: tags differ (${tags(source) || 'none'} in English, ${tags(tr) || 'none'} here)`)
      if (tr === source) warnings.push(`${key}: same as the English`)
    }
    for (const [key, tr] of Object.entries(t)) {
      if (!(key in en) && !extra.test(key)) errors.push(`${key}: no such key in en.js`)
      if (typeof tr !== 'string') continue
      const plain = tr.replace(/\{\w+\}|<\/?\w+>/g, '')
      if (!L.script.test(plain)) errors.push(`${key}: no ${L.scriptName} letters`)
      if (L.digits.test(plain)) errors.push(`${key}: ${L.scriptName} numerals (use 0-9)`)
      for (const [name, [from, to]] of Object.entries(blocks)) {
        if (name === L.scriptName) continue
        // the danda (U+0964, U+0965) is shared punctuation, not a Devanagari letter
        if ([...plain].some((ch) => ch.codePointAt(0) >= from && ch.codePointAt(0) <= to && ch !== '।' && ch !== '॥')) errors.push(`${key}: ${name} letters in a ${L.name} text`)
      }
    }
    for (const id of deckIds) {
      for (const part of ['name', 'tag']) if (!t[`deck.${id}.${part}`]) errors.push(`deck.${id}.${part}: deck ${part === 'tag' ? 'tagline' : 'name'} not translated`)
    }
    for (const e of errors) console.log(`✗ ${lang} ${e}`)
    if (process.argv.includes('--warnings')) for (const w of warnings) console.log(`! ${lang} ${w}`)
    console.log(`${L.name}: ${Object.keys(en).length} English keys, ${Object.keys(t).length} here, ${errors.length} errors, ${warnings.length} warnings`)
    if (errors.length) ok = false
  }
  console.log(ok ? "\napp text  ✓ no problems" : "\napp text  ✗ PROBLEMS FOUND")
  return ok
}

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const showWarnings = process.argv.includes('--warnings')
const langArg = args.find((a) => LANGS[a])
const deckArg = args.find((a) => !LANGS[a])
const decks = deckArg ? [deckArg] : allDecks()
const langs = langArg ? [langArg] : Object.keys(LANGS)

const report = {}
const warnings = []
let bad = false

for (const deckId of decks) {
  const deck = readDeck(deckId)
  const ids = new Set(deck.cards.map((c) => c.id))
  for (const lang of langs) {
    const dir = join(dataDir(deckId), 'i18n', lang)
    const r = { cards: 0, banks: 0, partial: 0, questions: 0, invalid: [], stale: [], problems: [], warnings: 0 }
    const note = (where, kind, en, tr, label) => {
      const c = checkText(lang, kind, en, tr)
      for (const e of c.errors) r.invalid.push(`${where} ${label}: ${e}`)
      for (const w of c.warnings) {
        r.warnings++
        warnings.push(`${deckId}/${lang} ${where} ${label}: ${w}`)
      }
    }

    // card text
    const cardsFile = join(dir, 'cards.json')
    if (existsSync(cardsFile)) {
      let o = null
      try {
        o = readJSON(cardsFile)
      } catch (e) {
        r.invalid.push(`cards.json: ${e.message}`)
      }
      if (o) {
        if (o.category !== deckId || o.lang !== lang) r.problems.push('cards.json: wrong category or lang field')
        for (const id of Object.keys(o.cards || {})) if (!ids.has(id)) r.problems.push(`cards.json: unknown card id ${id}`)
        if (deck.types) {
          for (const [key, label] of Object.entries(deck.types)) {
            if (!o.types?.[key] || !o.typeTags?.[key]) r.invalid.push(`cards.json: card type "${key}" has no label`)
            else {
              note('cards.json', 'short', label, o.types[key], `type ${key} chip`)
              note('cards.json', 'short', key, o.typeTags[key], `type ${key} tag`)
            }
          }
        }
        for (const c of deck.cards) {
          const t = o.cards?.[c.id]
          if (!t) continue
          note(c.id, 'short', c.title, t.title, 'title')
          note(c.id, 'short', c.subtitle, t.subtitle, 'sub-title')
          note(c.id, 'long', c.description, t.description, 'description')
          if (t.h !== cardHash(c)) r.stale.push(`${c.id} (card text)`)
          r.cards++
        }
      }
    }

    // question banks
    const qDir = join(dir, 'questions')
    const files = existsSync(qDir) ? readdirSync(qDir).filter((f) => f.endsWith('.json')) : []
    for (const f of files) {
      const cardId = f.replace(/\.json$/, '')
      if (!ids.has(cardId)) {
        r.problems.push(`orphan file questions/${f}`)
        continue
      }
      const en = readBank(deckId, cardId)
      if (!en) {
        r.problems.push(`questions/${f}: the card has no English bank`)
        continue
      }
      let tr
      try {
        tr = readJSON(join(qDir, f))
      } catch (e) {
        r.invalid.push(`${cardId}: ${e.message}`)
        continue
      }
      const qs = tr.questions
      const before = r.invalid.length
      if (tr.cardId !== cardId || tr.lang !== lang) r.invalid.push(`${cardId}: wrong cardId or lang field`)
      if (!Array.isArray(qs) || !qs.length || qs.length > en.questions.length) {
        r.invalid.push(`${cardId}: ${qs?.length ?? 0} questions, the English bank has ${en.questions.length}`)
        continue
      }
      // A bank may hold only some of the card's questions (the app shows the others in
      // English), but each must be a question of the English bank, once, in its order.
      const at = new Map(en.questions.map((e, i) => [e.id, i]))
      let stale = 0
      let last = -1
      qs.forEach((q) => {
        const i = at.get(q?.id)
        if (i === undefined) {
          r.invalid.push(`${cardId}: ${q?.id} is not a question of the English bank`)
          return
        }
        const e = en.questions[i]
        const tag = `${cardId} q${String(i + 1).padStart(2, '0')}`
        if (i <= last) {
          r.invalid.push(`${tag}: out of order or repeated`)
          return
        }
        last = i
        if (!Array.isArray(q.options) || q.options.length !== 4) {
          r.invalid.push(`${tag}: needs 4 options`)
          return
        }
        if (new Set(q.options).size !== 4) r.invalid.push(`${tag}: duplicate options`)
        if ('answer' in q || 'difficulty' in q) r.invalid.push(`${tag}: answer and difficulty belong to the English file only`)
        note(tag, 'long', e.q, q.q, 'question')
        q.options.forEach((o, k) => note(tag, 'short', e.options[k], o, `option ${k + 1}`))
        note(tag, 'long', e.explanation, q.explanation, 'explanation')
        if (q.h !== questionHash(e)) stale++
      })
      if (stale) r.stale.push(`${cardId} (${stale} question${stale === 1 ? '' : 's'})`)
      if (r.invalid.length === before) {
        if (qs.length === en.questions.length) r.banks++
        else r.partial++
        r.questions += qs.length
      }
    }

    if (r.invalid.length || r.stale.length || r.problems.length) bad = true
    if (r.cards || r.banks || r.partial || r.invalid.length || r.problems.length) (report[deckId] ||= {})[lang] = r
  }
}

if (showWarnings) for (const w of warnings) console.log(`! ${w}`)
console.log(JSON.stringify(report, null, 2))
const total = (k) => Object.values(report).reduce((n, d) => n + Object.values(d).reduce((m, r) => m + r[k], 0), 0)
console.log(`\ncards translated: ${total('cards')}, question banks: ${total('banks')} whole and ${total('partial')} partial (${total('questions')} questions), warnings: ${total('warnings')}${bad ? '  ✗ PROBLEMS FOUND' : '  ✓ no problems'}`)
if (bad) process.exit(1)
