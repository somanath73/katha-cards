// Language choice and the app's own text. No library: a string table per language
// (en.js is bundled; te.js and hi.js are separate chunks, fetched only when chosen)
// and a small context that hands components `t`.
//
//   const { lang, setLang, t, rich, deckText } = useI18n()
//   t('deck.played', { n: 3, total: 100 })            → "3/100 played"
//   rich('result.line', { b: (s) => <b>{s}</b> }, v)  → text with its <b>…</b> part wrapped
//   deckText(category)                                → { name, tagline } in the chosen language
//
// English is the default: the choice is the player's, not the browser's, and is
// kept on the device under katha-lang-v1. A key missing from a language falls
// back to English, so a half-translated table never shows a blank.
import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import en from './en'

export const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
]
const KEY = 'katha-lang-v1'
const tables = { en }
const loaders = { te: () => import('./te.js'), hi: () => import('./hi.js') }

export function savedLang() {
  try {
    const v = localStorage.getItem(KEY)
    return LANGS.some((l) => l.code === v) ? v : 'en'
  } catch {
    return 'en'
  }
}

// Fetches a language's table (once). False when it could not be loaded.
export async function loadLang(code) {
  if (tables[code]) return true
  if (!loaders[code]) return false
  try {
    tables[code] = (await loaders[code]()).default
    return true
  } catch {
    return false
  }
}

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s)
const find = (lang, key) => tables[lang]?.[key] ?? en[key]

function translate(lang, key, vars) {
  return fill(find(lang, key) ?? key, vars)
}

// "Go <b>Premium</b> now" + { b: (s) => <b>{s}</b> } → an array of text and elements.
function translateRich(lang, key, tags, vars) {
  const s = translate(lang, key, vars)
  const out = []
  const re = /<(\w+)>(.*?)<\/\1>/g
  let last = 0
  let m
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index))
    const wrap = tags?.[m[1]]
    out.push(<Fragment key={m.index}>{wrap ? wrap(m[2]) : m[2]}</Fragment>)
    last = m.index + m[0].length
  }
  if (last < s.length) out.push(s.slice(last))
  return out
}

function applyToDocument(lang) {
  document.documentElement.lang = lang
  document.title = translate(lang, 'meta.title')
}

const Ctx = createContext(null)

export function I18nProvider({ initial = 'en', children }) {
  const [lang, setLangState] = useState(initial)

  const setLang = useCallback(async (code) => {
    if (!(await loadLang(code))) return false
    try {
      localStorage.setItem(KEY, code)
    } catch {
      /* the choice still holds for this visit */
    }
    setLangState(code)
    return true
  }, [])

  useEffect(() => applyToDocument(lang), [lang])

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t: (key, vars) => translate(lang, key, vars),
      rich: (key, tags, vars) => translateRich(lang, key, tags, vars),
      // key if the language has it (or English does), else the fallback text
      tOr: (key, fallback, vars) => fill(find(lang, key) ?? fallback, vars),
      deckText: (cat) => ({
        name: find(lang, `deck.${cat.id}.name`) ?? cat.name,
        tagline: find(lang, `deck.${cat.id}.tag`) ?? cat.tagline,
      }),
    }),
    [lang, setLang],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useI18n = () => useContext(Ctx)

// For main.jsx: load the saved language before the first paint, so a Telugu or
// Hindi player never sees a flash of English.
export async function bootLang() {
  const code = savedLang()
  const lang = (await loadLang(code)) ? code : 'en'
  applyToDocument(lang)
  return lang
}
