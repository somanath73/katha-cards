// Supabase injects the project's API keys into every function. Current projects
// get JSON dictionaries keyed by key name (SUPABASE_PUBLISHABLE_KEYS and
// SUPABASE_SECRET_KEYS); the legacy single-value variables are the fallback, so
// the functions run on either kind of project.
function fromDict(dictVar: string, legacyVar: string): string {
  try {
    const d = JSON.parse(Deno.env.get(dictVar) ?? '{}')
    if (d && typeof d === 'object') {
      if (typeof d.default === 'string' && d.default) return d.default
      const first = Object.values(d).find((v) => typeof v === 'string' && v)
      if (first) return first as string
    }
  } catch {
    /* not JSON: fall through to the legacy variable */
  }
  return Deno.env.get(legacyVar) ?? ''
}

export const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''

// Browser-grade key: enough to ask Auth who a session token belongs to.
export const publishableKey = () => fromDict('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')

// Server-only key: bypasses Row Level Security. Never send it to a browser.
export const secretKey = () => fromDict('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')

// A yes/no secret such as STRIPE_MANAGED_PAYMENTS=true.
export const flag = (name: string) => /^(1|true|yes|on)$/i.test((Deno.env.get(name) ?? '').trim())
