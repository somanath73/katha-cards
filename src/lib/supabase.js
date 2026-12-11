import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
// The browser key. Supabase now issues a publishable key (sb_publishable_…); the
// legacy anon key still works and is read as a fallback. Both are public by design.
const anon = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

// "Accounts mode" turns on only when the URL and a key are set at build time.
// Otherwise the app stays in the static/device model and none of this loads.
export const BACKEND = Boolean(url && anon)

export const supabase = BACKEND
  ? createClient(url, anon, { auth: { persistSession: true, autoRefreshToken: true } })
  : null
