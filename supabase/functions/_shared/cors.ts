// Fail closed: default to the production site rather than a wildcard, so a
// forgotten ALLOWED_ORIGIN secret can't open checkout to any origin.
// ALLOWED_ORIGIN may list several origins, comma-separated. The first one is the
// site itself; add http://localhost:5180 to try a local build against the project.
const DEFAULT_ORIGIN = 'https://somanath73.github.io'

export const allowedOrigins = (Deno.env.get('ALLOWED_ORIGIN') || DEFAULT_ORIGIN)
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean)

export const isAllowedOrigin = (origin: string | null) => !!origin && allowedOrigins.includes(origin)

export function corsHeaders(req: Request) {
  const origin = req.headers.get('origin')
  return {
    'Access-Control-Allow-Origin': isAllowedOrigin(origin) ? origin! : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

export const json = (req: Request, obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders(req), 'content-type': 'application/json' },
  })
