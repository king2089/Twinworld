import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import Stripe from 'https://esm.sh/stripe@11.1.0?target=deno'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  httpClient: Stripe.createFetchHttpClient(),
})

const supabaseClient = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
)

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

serve(async (req) => {
  const signature = req.headers.get('stripe-signature')
  const body = await req.text()

  try {
    const event = stripe.webhooks.constructEvent(
      body,
      signature ?? '',
      Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? ''
    )

    console.log(`[stripe-webhook] ${event.type}`)

    if (event.type === 'account.updated') {
      const account = event.data.object as Stripe.Account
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
        console.log(`[stripe-webhook] payouts_enabled=${payouts_enabled} user=${userId.slice(0, 8)}…`)
      } else {
        const { error } = await supabaseClient
          .from('profiles')
          .update(payload)
          .eq('stripe_connect_id', account.id)
        if (error) throw error
        console.log(`[stripe-webhook] payouts_enabled=${payouts_enabled} account=${account.id.slice(0, 8)}…`)
      }
    }

    if (event.type === 'payout.paid' || event.type === 'payout.updated') {
      const payout = event.data.object as Stripe.Payout
      if (payout.status === 'paid' || payout.status === 'in_transit') {
        const tx = await findPayoutTransaction(payout.id)
        if (tx) {
          await supabaseClient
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
          console.log(`[stripe-webhook] payout ${payout.id} → ${payout.status}`)
        }
      }
    }

    if (event.type === 'payout.failed' || event.type === 'payout.canceled') {
      const payout = event.data.object as Stripe.Payout
      const tx = await findPayoutTransaction(payout.id)
      if (tx) {
        const totalDebit = Math.abs(Number(tx.amount))
        await supabaseClient.rpc('reverse_blogger_withdrawal', {
          p_user_id: tx.user_id,
          p_total_debit: totalDebit,
          p_stripe_payout_id: payout.id,
        })
        console.log(`[stripe-webhook] payout ${payout.id} failed — reversed $${totalDebit}`)
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    console.error(`❌ Webhook Error: ${error.message}`)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})
