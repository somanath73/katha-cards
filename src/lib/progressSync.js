// Pure helpers for keeping per-card progress in step with an account (accounts
// mode). No React, no network — see hooks/useProgress.js and App.jsx for the use.
//
//   data: { [cardId]: { plays, best, seen: [questionId] } }   this device, by card
//   meta: { decks: { [deck]: { plays, cards: { [cardId]: 1 }, last } }, streak }
//   rows: [{ deck, card_id, best, plays, seen }]              the account's saved copy

const union = (a, b) => Array.from(new Set([...(a || []), ...(b || [])]))

// The device's per-card progress with the account's saved rows folded in. Nothing
// is ever lowered: the higher score, the higher play count and every seen id win.
export function mergeRowsIntoData(data, rows) {
  if (!rows?.length) return data
  const next = { ...data }
  for (const r of rows) {
    if (!r?.card_id) continue
    const cur = next[r.card_id] || { plays: 0, best: 0, seen: [] }
    next[r.card_id] = {
      plays: Math.max(cur.plays || 0, r.plays || 0),
      best: Math.max(cur.best || 0, r.best || 0),
      seen: union(cur.seen, r.seen),
    }
  }
  return next
}

// The per-deck tally drives the dashboard (deck % and "decks played"), so cards
// played on another device have to be counted here too.
export function mergeRowsIntoMeta(meta, rows) {
  if (!rows?.length) return meta
  const decks = { ...(meta.decks || {}) }
  const plays = {}
  for (const r of rows) {
    if (!r?.deck || !r.card_id) continue
    const dd = decks[r.deck] || { plays: 0, cards: {}, last: 0 }
    decks[r.deck] = { ...dd, cards: { ...dd.cards, [r.card_id]: 1 } }
    plays[r.deck] = (plays[r.deck] || 0) + (r.plays || 0)
  }
  for (const [deck, n] of Object.entries(plays)) {
    decks[deck] = { ...decks[deck], plays: Math.max(decks[deck].plays || 0, n) }
  }
  return { ...meta, decks }
}

// What this device has that the account's saved copy lacks — cards played before
// signing in, mostly. Returns rows ready to upload, already merged with the saved
// values so an upload never lowers a score kept on the server.
export function rowsAheadOfSaved(data, meta, rows) {
  const saved = new Map((rows || []).map((r) => [`${r.deck}/${r.card_id}`, r]))
  const out = []
  for (const [deck, dd] of Object.entries(meta?.decks || {})) {
    for (const cardId of Object.keys(dd?.cards || {})) {
      const e = data?.[cardId]
      if (!e || typeof e.plays !== 'number') continue
      const r = saved.get(`${deck}/${cardId}`)
      const savedSeen = new Set(r?.seen || [])
      const mine = e.seen || []
      const ahead =
        !r || e.plays > (r.plays || 0) || (e.best || 0) > (r.best || 0) || mine.some((id) => !savedSeen.has(id))
      if (!ahead) continue
      out.push({
        deck,
        card_id: cardId,
        best: Math.max(e.best || 0, r?.best || 0),
        plays: Math.max(e.plays, r?.plays || 0),
        seen: union(r?.seen, mine),
      })
    }
  }
  return out
}
