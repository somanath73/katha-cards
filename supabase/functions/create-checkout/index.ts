// Creates a Stripe Checkout Session for the signed-in user.
// The user's id rides along in metadata so the webhook can grant entitlement.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { allowedOrigins, corsHeaders, json } from '../_shared/cors.ts'
import { SUPABASE_URL, flag, publishableKey } from '../_shared/env.ts'
import { stripeRequest } from '../_shared/stripe.ts'

// Where Stripe sends the buyer afterwards when the app passes no URL of its own.
const SITE_URL = Deno.env.get('SITE_URL') || `${allowedOrigins[0]}/katha-cards/`

// The app passes its own return URLs. They are used only when they are on an
// allowed origin, so the function can't be made to redirect a buyer elsewhere.
const onAllowedOrigin = (u: unknown): u is string => {
  if (typeof u !== 'string') return false
  try {
    return allowedOrigins.includes(new URL(u).origin)
  } catch {
    return false
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) })
  try {
    // Identify the caller from their Supabase session token.
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim()
    if (!token) return json(req, { error: 'auth required' }, 401)
    const supabase = createClient(SUPABASE_URL, publishableKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data } = await supabase.auth.getUser(token)
    const user = data?.user
    if (!user) return json(req, { error: 'auth required' }, 401)

    const body = await req.json().catch(() => ({}))
    const successUrl = onAllowedOrigin(body?.successUrl) ? body.successUrl : `${SITE_URL}?upgrade=success`
    const cancelUrl = onAllowedOrigin(body?.cancelUrl) ? body.cancelUrl : `${SITE_URL}?upgrade=cancel`

    // STRIPE_MANAGED_PAYMENTS=true sells through Stripe's Managed Payments ("Sold
    // through Link"): Stripe is the seller on record and handles sales tax. It has
    // to be activated in the Stripe Dashboard, and the product needs a tax code
    // that is eligible for it.
    const managed = flag('STRIPE_MANAGED_PAYMENTS')

    const session = await stripeRequest(Deno.env.get('STRIPE_SECRET_KEY') ?? '', 'POST', '/checkout/sessions', {
      mode: 'subscription',
      line_items: [{ price: Deno.env.get('STRIPE_PRICE_ID') ?? '', quantity: 1 }],
      customer_email: user.email || undefined,
      client_reference_id: user.id,
      metadata: { user_id: user.id },
      subscription_data: { metadata: { user_id: user.id } },
      success_url: successUrl,
      cancel_url: cancelUrl,
      ...(managed ? { managed_payments: { enabled: true } } : { allow_promotion_codes: true }),
    })
    return json(req, { url: session.url })
  } catch (e) {
    return json(req, { error: String((e as Error)?.message || e) }, 400)
  }
})
