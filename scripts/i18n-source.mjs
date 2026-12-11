// Writes the English text of a deck in the layout a translator fills in.
//
//   .content/_i18n/src/<deck>/cards.txt       the deck's card text (and its own type labels)
//   .content/_i18n/src/<deck>/<cardId>.txt    one card's questions
//
// Run:  node scripts/i18n-source.mjs <deck> [--cards id1,id2]
//       node scripts/i18n-source.mjs <deck> --rest                      (only what is not translated yet)
//       node scripts/i18n-source.mjs <deck> --first3 [--daily <days>]   (shared drafts, see below)
// The translated drafts go to .content/_i18n/<lang>/<deck>/ and are compiled by
// scripts/build-i18n.mjs. Everything under .content/ is git-ignored.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readDeck, readBank, srcDir, draftDir, root, LANGS, PART_FILE, parseQuestionsDraft } from './i18n-lib.mjs'

const args = process.argv.slice(2)
const deckId = args.find((a) => !a.startsWith('--'))
const ci = args.indexOf('--cards')
const only = ci !== -1 && args[ci + 1] ? new Set(args[ci + 1].split(',').map((s) => s.trim())) : null
const rest = args.includes('--rest')
const first3 = args.includes('--first3')
const di = args.indexOf('--daily')
const dailyDays = di !== -1 ? Number(args[di + 1]) || 0 : 0
const sharedOnly = first3 || dailyDays > 0 // then only the shared drafts are written
if (!deckId) {
  console.error('Usage: node scripts/i18n-source.mjs <deck> [--cards id1,id2] [--rest] [--first3] [--daily <days>]')
  process.exit(2)
}

const deck = readDeck(deckId)
const out = srcDir(deckId)
mkdirSync(out, { recursive: true })

// ---- --rest: what each language already has ------------------------------------
// A question counts as translated in a language when a shared draft (first3-N.txt,
// daily-N.txt) holds it, or when its card is complete there (the card's own draft
// plus the shared drafts cover the whole English bank). The source of a card then
// leaves out the questions that BOTH languages have, so nothing is translated
// twice; scripts/build-i18n.mjs puts a card's own draft and the shared drafts
// together. A card with an unfinished own draft is given out again in full.
const langs = Object.keys(LANGS)
const doneIn = {} // lang → Set of question ids
const completeIn = {} // lang → Set of card ids
if (rest) {
  for (const lang of langs) {
    const dir = draftDir(lang, deckId)
    const files = existsSync(dir) ? readdirSync(dir) : []
    const blocksOf = (f) => parseQuestionsDraft(readFileSync(join(dir, f), 'utf8')).blocks.map((b) => b.id)
    const shared = new Set()
    for (const f of files) if (PART_FILE.test(f)) for (const id of blocksOf(f)) shared.add(id)
    const done = new Set(shared)
    const complete = new Set()
    for (const c of deck.cards) {
      if (!files.includes(`${c.id}.txt`)) continue
      const bank = readBank(deckId, c.id)
      if (!bank) continue
      const have = new Set([...blocksOf(`${c.id}.txt`), ...shared])
      if (!bank.questions.every((x) => have.has(x.id))) continue
      complete.add(c.id)
      for (const x of bank.questions) done.add(x.id)
    }
    doneIn[lang] = done
    completeIn[lang] = complete
  }
}
const translated = (id) => rest && langs.every((l) => doneIn[l].has(id))

if (!sharedOnly) {
const lines = [`@deck ${deckId} — ${deck.name}`, '']
if (deck.types) {
  lines.push('@types')
  for (const [key, label] of Object.entries(deck.types)) lines.push(`${key}: ${label} | ${key}`)
  lines.push('')
}
for (const c of deck.cards) {
  lines.push(`@card ${c.id}   (type: ${c.type})`, `T: ${c.title}`, `S: ${c.subtitle}`, `D: ${c.description}`, '')
}
writeFileSync(join(out, 'cards.txt'), lines.join('\n'))

let banks = 0
let left = 0
const todo = Object.fromEntries(langs.map((l) => [l, []]))
for (const c of deck.cards) {
  if (only && !only.has(c.id)) continue
  const bank = readBank(deckId, c.id)
  if (!bank) continue
  const file = join(out, `${c.id}.txt`)
  const qs = bank.questions.filter((x) => !translated(x.id))
  if (!qs.length) {
    rmSync(file, { force: true }) // nothing left to translate for this card
    continue
  }
  const q = [`// ${c.title} — ${c.subtitle}`, `// ${c.description}`]
  if (qs.length < bank.questions.length) {
    q.push(`// (${bank.questions.length - qs.length} of this card's ${bank.questions.length} questions are translated already and are not in this file.)`)
  }
  q.push('')
  for (const x of qs) {
    q.push(`# ${x.id}   (${x.difficulty}; the right answer is option ${x.answer + 1})`, `Q: ${x.q}`)
    x.options.forEach((o, i) => q.push(`${i + 1}: ${o}`))
    q.push(`E: ${x.explanation}`, '')
  }
  writeFileSync(file, q.join('\n'))
  banks++
  left += qs.length
  if (rest) for (const l of langs) if (!completeIn[l].has(c.id)) todo[l].push(c.id)
}
console.log(
  `${deckId}: wrote cards.txt (${deck.cards.length} cards) and ${banks} question sources` +
    (rest ? ` holding the ${left} questions that are not translated in every language yet` : '') +
    ` → ${out}`,
)
if (rest) {
  for (const l of langs) {
    if (!todo[l].length) console.log(`${l}: nothing left to translate`)
    for (let i = 0; i < todo[l].length; i += 10) console.log(`${l} batch ${i / 10 + 1}: ${todo[l].slice(i, i + 10).join(',')}`)
  }
}
}

// ---- shared drafts: only some questions of many cards -------------------------
// --first3        the first three easy questions of every card — what a free player
//                 gets each time (src/lib/random.js) — 25 cards to a file: first3-N.txt
// --daily <days>  the hard questions of the cards the Daily Challenge will pick from
//                 this deck in the coming <days> days (src/lib/daily.js, with the
//                 decks that are live today): daily-N.txt
// The translated files keep these names; scripts/build-i18n.mjs reads them for
// every card, and a card's own draft may leave out what they hold.
const blockOf = (x) => [
  `# ${x.id}   (${x.difficulty}; the right answer is option ${x.answer + 1})`,
  `Q: ${x.q}`,
  ...x.options.map((o, i) => `${i + 1}: ${o}`),
  `E: ${x.explanation}`,
  '',
]
function writeShared(prefix, items, perFile) {
  for (const f of readdirSync(out)) if (new RegExp(`^${prefix}-\\d+\\.txt$`).test(f)) rmSync(join(out, f))
  let n = 0
  let count = 0
  for (let i = 0; i < items.length; i += perFile) {
    n++
    const q = []
    for (const { card, questions } of items.slice(i, i + perFile)) {
      q.push(`// ---- ${card.id}: ${card.title} — ${card.subtitle}`, `// ${card.description}`, '')
      for (const x of questions) q.push(...blockOf(x))
      count += questions.length
    }
    writeFileSync(join(out, `${prefix}-${n}.txt`), q.join('\n'))
  }
  return { files: n, questions: count }
}

if (first3) {
  const items = []
  for (const c of deck.cards) {
    const bank = readBank(deckId, c.id)
    if (!bank) continue
    const easy = bank.questions.filter((x) => x.difficulty === 'easy')
    items.push({ card: c, questions: (easy.length ? easy : bank.questions).slice(0, 3) })
  }
  const r = writeShared('first3', items, 25)
  console.log(`${deckId}: wrote ${r.files} first3 files (${items.length} cards, ${r.questions} questions) → ${out}`)
}

if (dailyDays > 0) {
  const fnv = (s) => {
    let h = 2166136261
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return h >>> 0
  }
  const cats = readFileSync(join(root, 'src', 'data', 'categories.js'), 'utf8')
  const live = [...cats.matchAll(/\{[^{}]*\bid:\s*'([^']+)'[^{}]*\blive:\s*(true|false)[^{}]*\}/g)].filter((m) => m[2] === 'true').map((m) => m[1])
  const items = []
  const seen = new Set()
  const day = new Date()
  for (let k = 0; k < dailyDays; k++) {
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    day.setDate(day.getDate() + 1)
    if (!live.length || live[fnv(`deck:${key}`) % live.length] !== deckId) continue
    const c = deck.cards[fnv(`card:${key}`) % deck.cards.length]
    if (seen.has(c.id)) continue
    seen.add(c.id)
    const bank = readBank(deckId, c.id)
    if (!bank) continue
    items.push({ card: c, questions: bank.questions.filter((x) => x.difficulty === 'hard') })
  }
  const r = writeShared('daily', items, 10)
  console.log(`${deckId}: wrote ${r.files} daily files (${items.length} cards in the next ${dailyDays} days, ${r.questions} questions) → ${out}`)
}
