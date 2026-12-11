// Compiles translation drafts into the files the app loads for a language.
//
//   .content/_i18n/<lang>/<deck>/cards*.txt     →  public/data/<deck>/i18n/<lang>/cards.json
//   .content/_i18n/<lang>/<deck>/<cardId>.txt   →  public/data/<deck>/i18n/<lang>/questions/<cardId>.json
//   .content/_i18n/<lang>/<deck>/first3-N.txt, daily-N.txt  →  the same files, holding only the questions
//       translated so far, for every card that has no draft of its own (a partial bank)
//
// Run:  node scripts/build-i18n.mjs <deck> <lang> [--cards id1,id2] [--check] [--warnings]
//   <lang>       te (Telugu) or hi (Hindi)
//   --cards      only the question drafts of these cards
//   --check      validate only, write nothing
//   --warnings   list every warning (figures that went missing, text left in Latin letters)
//
// The draft layouts are described in scripts/i18n-lib.mjs; scripts/i18n-source.mjs
// writes the English text in the same layout. A draft is refused when it does not
// line up with the English file (a missing question, three options, an empty line,
// the wrong script), because the app takes the answer index from the English file.
// What is not translated yet is simply left out: the app shows English for it.
//
// Stale translations. Every compiled file is stamped with a hash of the English it
// goes with, and the app shows a translation only while that hash still matches. So
// this script must never stamp an old translation with the hash of a changed English
// text. It remembers, per card, the English each translation was compiled against
// (.content/_i18n/<lang>/<deck>/_built/). When the English has changed since and the
// translation has not, the translation is left out (the app shows English for it) and
// listed as stale. Translate it again, or, when the old translation still fits the new
// English (a spelling fix in English, say), pass
//   --keep <cardId or questionId,...>
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  LANGS, dataDir, draftDir, readDeck, readBank, cardHash, questionHash,
  parseCardsDraft, parseQuestionsDraft, checkText, PART_FILE,
} from './i18n-lib.mjs'

const args = process.argv.slice(2)
const [deckId, lang] = args.filter((a) => !a.startsWith('--') && !['--cards', '--keep'].includes(args[args.indexOf(a) - 1]))
const ki = args.indexOf('--keep')
const keep = new Set(ki !== -1 && args[ki + 1] ? args[ki + 1].split(',').map((s) => s.trim()).filter(Boolean) : [])
const ci = args.indexOf('--cards')
const only = ci !== -1 && args[ci + 1] ? new Set(args[ci + 1].split(',').map((s) => s.trim()).filter(Boolean)) : null
const checkOnly = args.includes('--check')
const showWarnings = args.includes('--warnings')
if (!deckId || !LANGS[lang]) {
  console.error('Usage: node scripts/build-i18n.mjs <deck> <te|hi> [--cards id1,id2] [--check] [--warnings] [--keep id1,id2]')
  process.exit(2)
}

// ---- what each translation was compiled against (see "Stale translations" above) ----
// One small file per card, so helpers that build different cards at the same time do
// not overwrite each other: { "<id>": [hash of the English, hash of the translation] }.
const ledgerDir = join(draftDir(lang, deckId), '_built')
const readLedger = (name) => {
  const f = join(ledgerDir, `${name}.json`)
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}
}
const writeLedger = (name, data) => {
  if (checkOnly) return
  mkdirSync(ledgerDir, { recursive: true })
  writeFileSync(join(ledgerDir, `${name}.json`), JSON.stringify(data) + '\n')
}
const stale = []
const fresh = (led, id, enNow, trNow) => {
  const was = led[id]
  if (was && was[0] !== enNow && was[1] === trNow && !keep.has(id)) {
    stale.push(id)
    return false
  }
  led[id] = [enNow, trNow]
  return true
}

const deck = readDeck(deckId)
const src = draftDir(lang, deckId)
const out = join(dataDir(deckId), 'i18n', lang)
const failed = {}
const warned = {}
const fail = (where, msg) => (failed[where] ||= []).push(msg)
const warn = (where, msg) => (warned[where] ||= []).push(msg)
const run = (where, label, kind, en, tr) => {
  const r = checkText(lang, kind, en, tr)
  for (const e of r.errors) fail(where, `${label}: ${e}`)
  for (const w of r.warnings) warn(where, `${label}: ${w}`)
  return r.errors.length === 0
}

// ---- card text ----------------------------------------------------------------
let cardsDone = 0
const cardFiles = existsSync(src) ? readdirSync(src).filter((f) => /^cards.*\.txt$/.test(f)).sort() : []
if (cardFiles.length && !only) {
  const draft = parseCardsDraft(cardFiles.map((f) => readFileSync(join(src, f), 'utf8')).join('\n'))
  for (const e of draft.errors) fail('cards', e)
  const known = new Set(deck.cards.map((c) => c.id))
  for (const id of Object.keys(draft.cards)) if (!known.has(id)) fail('cards', `unknown card id: ${id}`)

  const overlay = { category: deckId, lang, cards: {} }
  const cardLed = readLedger('_cards')
  if (deck.types) {
    overlay.types = {}
    overlay.typeTags = {}
    for (const [key, label] of Object.entries(deck.types)) {
      const t = draft.types[key]
      if (!t) {
        fail('cards', `@types: no line for "${key}"`)
        continue
      }
      if (run('cards', `type ${key} chip`, 'short', label, t.chip)) overlay.types[key] = t.chip
      if (run('cards', `type ${key} tag`, 'short', key, t.tag)) overlay.typeTags[key] = t.tag
    }
  }
  for (const c of deck.cards) {
    const t = draft.cards[c.id]
    if (!t) continue
    const ok = [
      run(c.id, 'title', 'short', c.title, t.title),
      run(c.id, 'sub-title', 'short', c.subtitle, t.subtitle),
      run(c.id, 'description', 'long', c.description, t.description),
    ].every(Boolean)
    if (!ok) continue
    if (!fresh(cardLed, c.id, cardHash(c), cardHash(t))) continue
    overlay.cards[c.id] = { title: t.title, subtitle: t.subtitle, description: t.description, h: cardHash(c) }
    cardsDone++
  }
  writeLedger('_cards', cardLed)
  if (!checkOnly && cardsDone) {
    mkdirSync(out, { recursive: true })
    writeFileSync(join(out, 'cards.json'), JSON.stringify(overlay) + '\n')
  }
}

// ---- question banks -----------------------------------------------------------
// A card's questions come from its own draft <cardId>.txt (all of them) or, when
// that does not exist, from the shared drafts first3-N.txt / daily-N.txt, which
// hold only some questions of many cards (the first three easy ones, which free
// players get; the hard ones of coming Daily Challenge cards). Such a bank is
// partial: the app shows the card's other questions in English.
let banksDone = 0
let banksPartial = 0
const banksMissing = []
const parts = new Map() // cardId → blocks found in the shared drafts
for (const f of existsSync(src) ? readdirSync(src).filter((n) => PART_FILE.test(n)).sort() : []) {
  const d = parseQuestionsDraft(readFileSync(join(src, f), 'utf8'))
  for (const e of d.errors) fail(f, e)
  for (const b of d.blocks) {
    const cardId = b.id.replace(/-q\d\d$/, '')
    if (!parts.has(cardId)) parts.set(cardId, [])
    parts.get(cardId).push(b)
  }
}
const knownCards = new Set(deck.cards.map((c) => c.id))
for (const id of parts.keys()) if (!knownCards.has(id)) fail('shared drafts', `unknown card id: ${id}`)

for (const c of deck.cards) {
  if (only && !only.has(c.id)) continue
  const file = join(src, `${c.id}.txt`)
  const full = existsSync(file)
  if (!full && !parts.has(c.id)) {
    if (only) banksMissing.push(c.id)
    continue
  }
  const bank = readBank(deckId, c.id)
  if (!bank) {
    fail(c.id, 'no English question bank for this card')
    continue
  }
  const en = bank.questions
  let blocks = parts.get(c.id) || []
  let ownCount = 0
  let ok = true
  if (full) {
    // The card's own draft wins. A question it leaves out may come from a shared
    // draft (the first three are translated there first); together they must
    // cover the whole English bank.
    const d = parseQuestionsDraft(readFileSync(file, 'utf8'))
    for (const e of d.errors) fail(c.id, e)
    if (d.errors.length) ok = false
    const own = new Set(d.blocks.map((b) => b.id))
    ownCount = d.blocks.length
    blocks = [...d.blocks, ...blocks.filter((b) => !own.has(b.id))]
    const have = new Set(blocks.map((b) => b.id))
    const missing = en.filter((e) => !have.has(e.id)).map((e) => e.id.slice(-3))
    if (missing.length) {
      fail(c.id, `${missing.length} of the ${en.length} questions are missing: ${missing.join(', ')}`)
      ok = false
    }
  }
  const index = new Map(en.map((e, i) => [e.id, i]))
  const seen = new Set()
  const led = readLedger(c.id)
  const rows = []
  let last = -1
  for (const [k, b] of blocks.entries()) {
    const i = index.get(b.id)
    const tag = b.id.slice(-3)
    if (i === undefined) {
      fail(c.id, `${b.id}: no such question in the English bank`)
      ok = false
      continue
    }
    if (seen.has(b.id)) {
      fail(c.id, `${tag}: translated twice`)
      ok = false
      continue
    }
    seen.add(b.id)
    if (k < ownCount) {
      if (i < last) {
        fail(c.id, `${tag} is out of order (keep the English order)`)
        ok = false
      }
      last = i
    }
    const e = en[i]
    if (b.q === null || b.explanation === null || b.options.some((o) => o === null)) {
      fail(c.id, `${tag}: needs Q:, 1: to 4: and E:`)
      ok = false
      continue
    }
    const good = [
      run(c.id, `${tag} question`, 'long', e.q, b.q),
      ...b.options.map((o, k) => run(c.id, `${tag} option ${k + 1}`, 'short', e.options[k], o)),
      run(c.id, `${tag} explanation`, 'long', e.explanation, b.explanation),
    ].every(Boolean)
    if (new Set(b.options).size !== 4) {
      fail(c.id, `${tag}: two options are the same`)
      ok = false
    }
    if (!good) ok = false
    if (good && !fresh(led, b.id, questionHash(e), questionHash(b))) continue
    rows.push({ i, q: { id: b.id, q: b.q, options: b.options, explanation: b.explanation, h: questionHash(e) } })
  }
  writeLedger(c.id, led)
  if (!ok || !rows.length) continue
  const questions = rows.sort((a, b) => a.i - b.i).map((r) => r.q)
  if (!checkOnly) {
    mkdirSync(join(out, 'questions'), { recursive: true })
    writeFileSync(join(out, 'questions', `${c.id}.json`), JSON.stringify({ cardId: c.id, lang, questions }) + '\n')
  }
  banksDone++
  if (questions.length < en.length) banksPartial++
}

// ---- report -------------------------------------------------------------------
const failedIds = Object.keys(failed)
for (const id of failedIds) {
  console.log(`\n✗ ${id}`)
  for (const e of failed[id].slice(0, 25)) console.log(`    ${e}`)
  if (failed[id].length > 25) console.log(`    … and ${failed[id].length - 25} more`)
}
if (stale.length) {
  console.log(`\n⚠ stale, left in English (${stale.length}): the English text changed after these were translated.`)
  console.log('    ' + stale.join(', '))
  console.log('    Translate them again, or pass --keep <ids> where the old translation still fits.')
}
const warnCount = Object.values(warned).reduce((n, w) => n + w.length, 0)
if (showWarnings) {
  for (const [id, ws] of Object.entries(warned)) {
    console.log(`\n! ${id}`)
    for (const w of ws) console.log(`    ${w}`)
  }
}
console.log(
  `\n${deckId} (${LANGS[lang].name}): card text ${cardsDone}/${deck.cards.length}, question banks ${banksDone} ${checkOnly ? 'valid' : 'built'}${banksPartial ? ` (${banksPartial} of them partial)` : ''}, ` +
    `${failedIds.length} with errors, ${warnCount} warnings${warnCount && !showWarnings ? ' (--warnings lists them)' : ''}` +
    (banksMissing.length ? `, no draft for: ${banksMissing.join(', ')}` : ''),
)
if (failedIds.length || banksMissing.length) process.exit(1)
