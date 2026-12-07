// Compiles plain-text question drafts into the JSON banks the app reads.
//
//   .content/<deck>/<cardId>.txt   →   public/data/<deck>/questions/<cardId>.json
//
// A draft holds 30 blocks for one card — 10 easy, then 12 medium, then 8 hard:
//
//   @easy
//   Q: In which state is the Meenakshi Amman Temple?
//   A: Tamil Nadu                      ← the correct answer
//   X: Kerala                          ← three wrong answers
//   X: Karnataka
//   X: Andhra Pradesh
//   E: The temple stands at the heart of Madurai in Tamil Nadu.
//
// Writing the right answer on its own line (instead of an index into a list)
// removes the commonest authoring slip, a key that points at the wrong option.
// Options are then placed with a seed taken from the card and question ids, so
// each answer position is used equally often and a rebuild changes nothing.
//
// The first three easy questions are what free players see, so lead with the
// card's most iconic facts.
//
// Run:  node scripts/build-questions.mjs <deck> [--cards id1,id2] [--check]
//   --cards   only these cards (a missing draft is then an error)
//   --check   validate only, write nothing
// Drafts live in .content/ (gitignored); the JSON is what ships.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const deckId = args.find((a) => !a.startsWith('--'))
const flag = (name) => {
  const i = args.indexOf(name)
  return i === -1 ? null : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true
}
const only = typeof flag('--cards') === 'string' ? new Set(flag('--cards').split(',').map((s) => s.trim()).filter(Boolean)) : null
const checkOnly = Boolean(flag('--check'))

if (!deckId) {
  console.error('Usage: node scripts/build-questions.mjs <deck> [--cards id1,id2] [--check]')
  process.exit(2)
}

const PLAN = [
  ['easy', 10],
  ['medium', 12],
  ['hard', 8],
]
const TOTAL = PLAN.reduce((n, [, c]) => n + c, 0)
const LIMITS = { q: 240, option: 90, explanation: 320 }
const BANNED_OPTION = /\b(all|none|both|neither|any) of (the|these|them)\b|\ball of the above\b|\bnone of the above\b|\bboth [a-d] and [a-d]\b|^(both|neither)$/i

const deckDir = join(root, 'public', 'data', deckId)
const srcDir = join(root, '.content', deckId)
const deck = JSON.parse(readFileSync(join(deckDir, 'cards.json'), 'utf8'))
const cardIds = deck.cards.map((c) => c.id)
if (only) for (const id of only) if (!cardIds.includes(id)) console.error(`! unknown card id in --cards: ${id}`)

const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// FNV-1a → mulberry32: a small deterministic PRNG keyed by the question id.
function rng(seedText) {
  let h = 2166136261
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function parse(text) {
  const blocks = []
  const errors = []
  let cur = null
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.startsWith('#')) return
    const head = line.match(/^@(easy|medium|hard)$/i)
    if (head) {
      cur = { difficulty: head[1].toLowerCase(), q: null, a: null, x: [], e: null, line: i + 1 }
      blocks.push(cur)
      return
    }
    const field = line.match(/^([QAXE]):\s*(.*)$/)
    if (!field || !cur) {
      errors.push(`line ${i + 1}: not a recognised line → "${line.slice(0, 60)}"`)
      return
    }
    const [, key, value] = field
    const v = value.replace(/\s+/g, ' ').trim()
    if (key === 'X') cur.x.push(v)
    else {
      const k = key.toLowerCase()
      if (cur[k] !== null) errors.push(`line ${i + 1}: second ${key}: in one block`)
      cur[k] = v
    }
  })
  return { blocks, errors }
}

function check(cardId, blocks) {
  const errors = []
  const warnings = []
  if (blocks.length !== TOTAL) errors.push(`${blocks.length} questions, expected ${TOTAL}`)

  const expected = PLAN.flatMap(([d, n]) => Array(n).fill(d))
  const got = blocks.map((b) => b.difficulty)
  if (blocks.length === TOTAL && got.join() !== expected.join()) {
    const count = (d) => got.filter((g) => g === d).length
    errors.push(
      `difficulty order must be ${PLAN.map(([d, n]) => `${n} ${d}`).join(', ')} — got ${PLAN.map(([d]) => `${count(d)} ${d}`).join(', ')}${
        PLAN.every(([d, n]) => count(d) === n) ? ' (right counts, wrong order)' : ''
      }`,
    )
  }

  const seenQ = new Map()
  const answers = new Map()
  let longest = 0
  blocks.forEach((b, i) => {
    const tag = `q${String(i + 1).padStart(2, '0')} (line ${b.line})`
    if (!b.q) errors.push(`${tag}: missing Q:`)
    if (!b.a) errors.push(`${tag}: missing A:`)
    if (!b.e) errors.push(`${tag}: missing E:`)
    if (b.x.length !== 3) errors.push(`${tag}: ${b.x.length} X: lines, need exactly 3`)
    if (!b.q || !b.a || !b.e || b.x.length !== 3) return

    const options = [b.a, ...b.x]
    if (options.some((o) => !o)) errors.push(`${tag}: empty option`)
    if (new Set(options.map(norm)).size !== 4) errors.push(`${tag}: two options are the same`)
    for (const o of options) {
      if (o.length > LIMITS.option) errors.push(`${tag}: option over ${LIMITS.option} chars → "${o.slice(0, 40)}…"`)
      if (BANNED_OPTION.test(o)) errors.push(`${tag}: "${o}" breaks when options are shuffled — use four concrete answers`)
    }
    if (b.q.length > LIMITS.q) errors.push(`${tag}: question over ${LIMITS.q} chars`)
    if (b.e.length > LIMITS.explanation) errors.push(`${tag}: explanation over ${LIMITS.explanation} chars`)
    if (!/[?:]$|_{2,}/.test(b.q) && !/\?/.test(b.q)) warnings.push(`${tag}: question has no question mark`)

    const nq = norm(b.q)
    if (seenQ.has(nq)) errors.push(`${tag}: same question as ${seenQ.get(nq)}`)
    else seenQ.set(nq, tag)
    const na = norm(b.a)
    answers.set(na, [...(answers.get(na) || []), tag])
    if (b.x.every((x) => b.a.length > x.length * 1.5 + 6)) longest++
  })

  for (const [a, tags] of answers) if (tags.length > 3) warnings.push(`"${a}" is the answer ${tags.length} times (${tags.map((t) => t.split(' ')[0]).join(', ')}) — vary the facts`)
  if (blocks.length && longest / blocks.length > 0.25) warnings.push(`the correct answer is much the longest option in ${longest} questions — it gives itself away`)
  return { errors, warnings }
}

const quote = (s) => JSON.stringify(s)
function render(cardId, questions) {
  const body = questions
    .map(
      (q) =>
        `    {\n      "id": ${quote(q.id)},\n      "difficulty": ${quote(q.difficulty)},\n      "q": ${quote(q.q)},\n      "options": [${q.options.map(quote).join(', ')}],\n      "answer": ${q.answer},\n      "explanation": ${quote(q.explanation)}\n    }`,
    )
    .join(',\n')
  return `{\n  "cardId": ${quote(cardId)},\n  "questions": [\n${body}\n  ]\n}\n`
}

function shuffleInPlace(list, rand) {
  for (let k = list.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1))
    ;[list[k], list[j]] = [list[j], list[k]]
  }
  return list
}

function compile(cardId, blocks) {
  // Deal the answer positions from an evenly filled, shuffled hand (A,B,C,D
  // repeated) so each position is the right one about as often within a card.
  const slots = shuffleInPlace(blocks.map((_, i) => i % 4), rng(cardId))
  // Free players meet the first three questions every time they open a card, so
  // those three must not share an answer position: where one repeats, trade it
  // for a later slot (a swap, so the hand stays evenly filled).
  for (let i = 1; i < 3 && i < slots.length; i++) {
    const seen = slots.slice(0, i)
    if (!seen.includes(slots[i])) continue
    const j = slots.findIndex((s, k) => k > 2 && !seen.includes(s))
    if (j !== -1) [slots[i], slots[j]] = [slots[j], slots[i]]
  }
  return blocks.map((b, i) => {
    const id = `${cardId}-q${String(i + 1).padStart(2, '0')}`
    const options = shuffleInPlace([...b.x], rng(id))
    options.splice(slots[i], 0, b.a)
    return { id, difficulty: b.difficulty, q: b.q, options, answer: slots[i], explanation: b.e }
  })
}

const todo = cardIds.filter((id) => !only || only.has(id))
const report = { built: [], missing: [], failed: {}, warnings: {} }
if (!checkOnly) mkdirSync(join(deckDir, 'questions'), { recursive: true })

for (const cardId of todo) {
  const src = join(srcDir, `${cardId}.txt`)
  if (!existsSync(src)) {
    report.missing.push(cardId)
    continue
  }
  const { blocks, errors: parseErrors } = parse(readFileSync(src, 'utf8'))
  const { errors, warnings } = check(cardId, blocks)
  const all = [...parseErrors, ...errors]
  if (warnings.length) report.warnings[cardId] = warnings
  if (all.length) {
    report.failed[cardId] = all
    continue
  }
  if (!checkOnly) writeFileSync(join(deckDir, 'questions', `${cardId}.json`), render(cardId, compile(cardId, blocks)))
  report.built.push(cardId)
}

const failedIds = Object.keys(report.failed)
for (const id of failedIds) {
  console.log(`\n✗ ${id}`)
  for (const e of report.failed[id]) console.log(`    ${e}`)
}
for (const [id, ws] of Object.entries(report.warnings)) {
  console.log(`\n! ${id}`)
  for (const w of ws) console.log(`    ${w}`)
}
console.log(
  `\n${deckId}: ${report.built.length} ${checkOnly ? 'valid' : 'built'}, ${failedIds.length} failed, ${report.missing.length} without a draft` +
    (report.missing.length && report.missing.length <= 12 ? ` (${report.missing.join(', ')})` : ''),
)
if (failedIds.length || (only && report.missing.length)) process.exit(1)
