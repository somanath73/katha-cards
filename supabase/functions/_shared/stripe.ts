// Minimal Stripe REST helpers for the Edge Functions. No SDK: the API version is
// explicit, and nothing here depends on a CDN build of stripe-node.
// Kept free of Deno globals so the helpers can also be exercised under Node.

export const STRIPE_API = 'https://api.stripe.com/v1'
// Managed Payments ("Sold through Link") needs 2025-03-31.basil or later.
export const STRIPE_VERSION = '2025-03-31.basil'

type Params = Record<string, unknown>

// Stripe's form encoding: { a: { b: [{ c: 1 }] } }  ->  a[b][0][c]=1
export function formEncode(obj: Params, prefix = '', out = new URLSearchParams()): URLSearchParams {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue
    const key = prefix ? `${prefix}[${k}]` : k
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (item === undefined || item === null) return
        if (typeof item === 'object') formEncode(item as Params, `${key}[${i}]`, out)
        else out.append(`${key}[${i}]`, String(item))
      })
    } else if (typeof v === 'object') {
      formEncode(v as Params, key, out)
    } else {
      out.append(key, String(v))
    }
  }
  return out
}

// One Stripe API call. Throws with Stripe's own message when the call fails.
export async function stripeRequest(
  secretKey: string,
  method: 'GET' | 'POST',
  path: string,
  params?: Params,
  fetchImpl: typeof fetch = fetch,
) {
  if (!secretKey) throw new Error('STRIPE_SECRET_KEY is not set')
  const res = await fetchImpl(`${STRIPE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Stripe-Version': STRIPE_VERSION,
      ...(params ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: params ? formEncode(params).toString() : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error?.message || `Stripe request failed (${res.status})`)
  return data
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

// Constant-time comparison of two hex strings.
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// Verify a Stripe-Signature header: "t=<unix seconds>,v1=<hex>[,v1=<hex>…]".
// Stripe signs `${t}.${rawBody}` with HMAC-SHA256 and the endpoint's signing
// secret. A timestamp more than `toleranceSec` away from now is refused, so a
// captured delivery cannot be replayed later.
export async function verifyStripeSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  toleranceSec = 300,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!header || !secret) return false
  let t = ''
  const v1: string[] = []
  for (const part of header.split(',')) {
    const i = part.indexOf('=')
    if (i === -1) continue
    const k = part.slice(0, i).trim()
    const v = part.slice(i + 1).trim()
    if (k === 't') t = v
    else if (k === 'v1') v1.push(v)
  }
  const ts = Number(t)
  if (!t || !Number.isFinite(ts) || !v1.length) return false
  if (Math.abs(nowSec - ts) > toleranceSec) return false
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${rawBody}`)))
  return v1.some((sig) => safeEqual(sig.toLowerCase(), expected))
}
