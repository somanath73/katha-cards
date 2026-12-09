// Writes public/data/<deck>/credits.json, the list the in-deck "Image credits" panel
// shows: one entry per card that has a real photo, in card order. It is the last
// step of the photo workflow described at the top of scripts/fetch-wiki-images.mjs:
//   node scripts/build-credits.mjs <deck>
// The entries come from the fetch script's attribution file,
// .art/<deck>.attribution.json. That file is git-ignored, so on a given machine it can
// be missing, hold only the cards fetched there, or be older than a photo that came in
// through git. So:
//   - a card the attribution file does not have keeps the entry already in credits.json;
//   - where the two disagree, the attribution entry wins only if the card's .webp has
//     changed since the last commit, that is, it was fetched here just now. Otherwise
//     the entry in credits.json stays and the card is named in the output. (To take the
//     attribution entry anyway, remove the card's entry from credits.json and run this
//     again.)
//   - a card whose .webp is gone (its photo was dropped) loses its entry.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const category = process.argv[2]
if (!category) {
  console.error('usage: node scripts/build-credits.mjs <deck>')
  process.exit(1)
}
const deckDir = join(root, `public/data/${category}`)
const creditsPath = join(deckDir, 'credits.json')
const attrPath = join(root, `.art/${category}.attribution.json`)
const readList = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [])

const current = new Map(readList(creditsPath).map((e) => [e.id, e]))
const fetched = new Map(readList(attrPath).map((e) => [e.id, e]))
const hasArt = (id) => existsSync(join(deckDir, 'art', `${id}.webp`))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// The ids of the photos that differ from the last commit (new or modified .webp
// files), or null where git cannot say: then the attribution file is trusted.
function photosChangedSinceCommit() {
  try {
    const out = execFileSync('git', ['status', '--porcelain', '--untracked-files=all', '--', `public/data/${category}/art`], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const paths = out.split(/\r?\n/).map((line) => line.slice(3).split(' -> ').pop().replace(/^"|"$/g, ''))
    return new Set(paths.filter((p) => p.endsWith('.webp')).map((p) => p.slice(p.lastIndexOf('/') + 1, -'.webp'.length)))
  } catch {
    return null
  }
}
const changedPhotos = photosChangedSinceCommit()

// Card order, so the panel reads like the deck and a re-run gives the same file.
const { cards } = JSON.parse(readFileSync(join(deckDir, 'cards.json'), 'utf8'))
const credits = []
const changed = []
const leftAlone = []
for (const { id } of cards) {
  if (!hasArt(id)) continue
  const had = current.get(id)
  const got = fetched.get(id)
  let entry = got || had
  if (got && had && !same(got, had) && changedPhotos && !changedPhotos.has(id)) {
    entry = had
    leftAlone.push(id)
  }
  if (!entry) continue
  credits.push(entry)
  if (!same(entry, had)) changed.push(id)
}
const kept = new Set(credits.map((e) => e.id))
const dropped = [...current.keys()].filter((id) => !kept.has(id))

if (!credits.length && !current.size) {
  console.log(`${category}: no photo credits, credits.json not written`)
  process.exit(0)
}
writeFileSync(creditsPath, JSON.stringify(credits, null, 2))
console.log(`${category}: ${credits.length} credits written to public/data/${category}/credits.json`)
if (changed.length) console.log(`  new or changed: ${changed.join(', ')}`)
if (dropped.length) console.log(`  dropped (no .webp, or not a card): ${dropped.join(', ')}`)
if (leftAlone.length)
  console.log(`  left as they were (photo unchanged since the last commit, but .art/${category}.attribution.json has another entry): ${leftAlone.join(', ')}`)
