import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import Stripe from 'https://esm.sh/stripe@11.1.0?target=deno'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const stripeSecret = Deno.env.get('STRIPE_SECRET_KEY') ?? ''
const webhookSecret =
  Deno.env.get('STRIPE_ONBOARDING_WEBHOOK_SECRET') ??
  Deno.env.get('STRIPE_WEBHOOK_SECRET') ??
  ''
const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

const stripe = new Stripe(stripeSecret, {
  httpClient: Stripe.createFetchHttpClient(),
})

const supabaseClient = createClient(supabaseUrl, serviceRoleKey)

const json = (body: Record<string, unknown>, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

async function findPayoutTransaction(stripePayoutId: string) {
  const { data: rows, error } = await supabaseClient
    .from('wallet_transactions')
    .select('id, user_id, amount, status, metadata')
    .eq('type', 'payout')
    .in('status', ['pending', 'processing'])
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) throw error
  return (rows || []).find((row) => row.metadata?.stripe_payout_id === stripePayoutId) ?? null
}

async function handleAccountUpdated(account: Stripe.Account) {
  const userId = account.metadata?.userId
  const payouts_enabled =
    Boolean(account.payouts_enabled) || account.capabilities?.transfers === 'active'

  const payload = {
    stripe_connect_id: account.id,
    payouts_enabled,
    stripe_details_submitted: Boolean(account.details_submitted),
  }

  if (userId) {
    const { error } = await supabaseClient.from('profiles').update(payload).eq('id', userId)
    if (error) throw error
    console.log(`[stripe-onboarding-webhook] account.updated user=${userId.slice(0, 8)} payouts=${payouts_enabled}`)
    return
  }

  const { error } = await supabaseClient
    .from('profiles')
    .update(payload)
    .eq('stripe_connect_id', account.id)

  if (error) throw error
  console.log(`[stripe-onboarding-webhook] account.updated account=${account.id.slice(0, 10)} payouts=${payouts_enabled}`)
}

async function handlePayoutPaidOrUpdated(payout: Stripe.Payout) {
  if (payout.status !== 'paid' && payout.status !== 'in_transit') return

  const tx = await findPayoutTransaction(payout.id)
  if (!tx) {
    console.log(`[stripe-onboarding-webhook] no pending tx for payout ${payout.id}`)
    return
  }

  const { error } = await supabaseClient
    .from('wallet_transactions')
    .update({
      status: payout.status === 'paid' ? 'completed' : 'processing',
      metadata: {
        ...tx.metadata,
        stripe_payout_status: payout.status,
        stripe_arrival_date: payout.arrival_date ?? null,
      },
    })
    .eq('id', tx.id)

  if (error) throw error
  console.log(`[stripe-onboarding-webhook] payout ${payout.id} → ${payout.status}`)
}

async function handlePayoutFailedOrCanceled(payout: Stripe.Payout) {
  const tx = await findPayoutTransaction(payout.id)
  if (!tx) {
    console.log(`[stripe-onboarding-webhook] no tx to reverse for payout ${payout.id}`)
    return
  }

  const totalDebit = Math.abs(Number(tx.amount))
  const { error } = await supabaseClient.rpc('reverse_blogger_withdrawal', {
    p_user_id: tx.user_id,
    p_total_debit: totalDebit,
    p_stripe_payout_id: payout.id,
  })

  if (error) throw error
  console.log(`[stripe-onboarding-webhook] payout ${payout.id} reversed $${totalDebit}`)
}

async function dispatchEvent(event: Stripe.Event) {
  switch (event.type) {
    case 'account.updated':
      await handleAccountUpdated(event.data.object as Stripe.Account)
      break
    case 'payout.paid':
    case 'payout.updated':
      await handlePayoutPaidOrUpdated(event.data.object as Stripe.Payout)
      break
    case 'payout.failed':
    case 'payout.canceled':
      await handlePayoutFailedOrCanceled(event.data.object as Stripe.Payout)
      break
    default:
      console.log(`[stripe-onboarding-webhook] ignored ${event.type}`)
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200 })
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405)
  }

  if (!stripeSecret || !supabaseUrl || !serviceRoleKey) {
    console.error('[stripe-onboarding-webhook] missing STRIPE_SECRET_KEY or Supabase env')
    return json({ error: 'Server configuration error' }, 500)
  }

  if (!webhookSecret) {
    console.error(
      '[stripe-onboarding-webhook] missing STRIPE_ONBOARDING_WEBHOOK_SECRET or STRIPE_WEBHOOK_SECRET'
    )
    return json({ error: 'Webhook secret not configured' }, 500)
  }

  const signature = req.headers.get('stripe-signature')
  if (!signature) {
    return json({ error: 'Missing stripe-signature header' }, 400)
  }

  const body = await req.text()

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[stripe-onboarding-webhook] signature verification failed: ${message}`)
    return json({ error: 'Invalid signature' }, 400)
  }

  try {
    await dispatchEvent(event)
    return json({ received: true, type: event.type }, 200)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[stripe-onboarding-webhook] handler error ${event.type}: ${message}`)
    return json({ error: message, type: event.type }, 500)
  }
})
