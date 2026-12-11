// Stripe webhook -> writes entitlement (admin client, bypasses RLS).
// Configure this URL in Stripe with events:
//   checkout.session.completed, customer.subscription.created/updated/deleted
// The platform's JWT check is off for this function (supabase/config.toml):
// Stripe can't send a Supabase JWT, so the function verifies Stripe's signature.
//
// Hardening (per security review): we trust ONLY the server-set metadata.user_id,
// re-fetch the live subscription from Stripe as the source of truth (handles
// unpaid sessions + out-of-order delivery), and dedupe on event.id.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { SUPABASE_URL, secretKey } from '../_shared/env.ts'
import { stripeRequest, verifyStripeSignature } from '../_shared/stripe.ts'

const admin = createClient(SUPABASE_URL, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
})

const iso = (unixSeconds?: number | null) =>
  unixSeconds ? new Date(unixSeconds * 1000).toISOString() : null

// deno-lint-ignore no-explicit-any
type StripeObject = Record<string, any>

Deno.serve(async (req) => {
  const body = await req.text()
  const signed = await verifyStripeSignature(
    body,
    req.headers.get('stripe-signature'),
    Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '',
  )
  if (!signed) return new Response('bad signature', { status: 400 })

  let event: { id: string; type: string; data: { object: StripeObject } }
  try {
    event = JSON.parse(body)
  } catch {
    return new Response('bad payload', { status: 400 })
  }
  if (!event?.id || !event?.type || !event?.data?.object) return new Response('bad payload', { status: 400 })

  // Idempotency / replay guard — skip events we've already applied.
  const seen = await admin.from('webhook_events').select('event_id').eq('event_id', event.id).maybeSingle()
  if (seen.data) return new Response('duplicate', { status: 200 })

  const obj = event.data.object

  // Resolve the subscription id + the user from server-set metadata only.
  let subscriptionId: string | undefined
  let userId: string | undefined
  if (event.type === 'checkout.session.completed') {
    if (obj.payment_status !== 'paid' && obj.payment_status !== 'no_payment_required') {
      return new Response('unpaid', { status: 200 })
    }
    subscriptionId = obj.subscription ? String(obj.subscription) : undefined
    userId = (obj.metadata?.user_id as string) || undefined // NOT client_reference_id
  } else if (event.type.startsWith('customer.subscription.')) {
    subscriptionId = obj.id ? String(obj.id) : undefined
    userId = (obj.metadata?.user_id as string) || undefined
  } else {
    return new Response('ignored', { status: 200 })
  }
  if (!subscriptionId) return new Response('no subscription', { status: 200 })

  try {
    // Source of truth: the live subscription, not the (possibly stale) event body.
    const sub: StripeObject = await stripeRequest(
      Deno.env.get('STRIPE_SECRET_KEY') ?? '',
      'GET',
      `/subscriptions/${encodeURIComponent(subscriptionId)}`,
    )

    // Fall back to the subscription's own metadata, then to an existing mapping
    // (e.g. on delete, when the event carries no metadata).
    if (!userId) userId = (sub.metadata?.user_id as string) || undefined
    if (!userId) {
      const { data } = await admin
        .from('entitlements')
        .select('user_id')
        .eq('stripe_subscription_id', subscriptionId)
        .maybeSingle()
      userId = data?.user_id
    }
    if (!userId) return new Response('unmapped', { status: 200 })

    const active = sub.status === 'active' || sub.status === 'trialing'
    // Newer API versions carry the period on the subscription item.
    const periodEnd = sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end

    const { error } = await admin.from('entitlements').upsert({
      user_id: userId,
      is_premium: active,
      status: sub.status,
      current_period_end: iso(periodEnd),
      stripe_customer_id: String(sub.customer),
      stripe_subscription_id: sub.id,
      updated_at: new Date().toISOString(),
    })
    // A failed write must not look applied: answer 500 so Stripe delivers again.
    if (error) return new Response(`entitlement write failed: ${error.message}`, { status: 500 })

    // Record only after a successful apply (so a mid-failure lets Stripe retry).
    await admin.from('webhook_events').insert({ event_id: event.id }).then(
      () => {},
      () => {},
    )
  } catch (e) {
    return new Response(`handler error: ${(e as Error).message}`, { status: 500 })
  }

  return new Response('ok', { status: 200 })
})
