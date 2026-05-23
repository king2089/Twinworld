import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import Stripe from 'https://esm.sh/stripe@11.1.0?target=deno'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  httpClient: Stripe.createFetchHttpClient(),
})

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const MIN_PAYOUT_USD = 1

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json().catch(() => ({}))
    const amount = Number(body.amount)
    const payout_method = String(body.payout_method || 'standard').toLowerCase()
    const fee = Number(body.fee || 0)

    if (!amount || amount < MIN_PAYOUT_USD) {
      return json({ error: `Minimum cash out is $${MIN_PAYOUT_USD}.00` }, 400)
    }

    if (!['standard', 'instant'].includes(payout_method)) {
      return json({ error: 'Invalid payout method' }, 400)
    }

    const authHeader = req.headers.get('Authorization')
    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader ?? '' } } }
    )

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { data: { user }, error: authError } = await supabaseUser.auth.getUser()
    if (authError || !user) {
      return json({ error: 'Unauthorized' }, 401)
    }

    const { data: profile, error: profileError } = await supabaseUser
      .from('profiles')
      .select('stripe_connect_id, payouts_enabled, stripe_details_submitted, artist_mode_active, creator_mode_active, gamer_mode_active, blogger_mode_active')
      .eq('id', user.id)
      .single()

    if (profileError || !profile?.stripe_connect_id) {
      return json({
        error: 'Stripe Connect is not set up. Complete payout onboarding first.',
        code: 'NO_STRIPE_ACCOUNT',
      }, 400)
    }

    const connectId = profile.stripe_connect_id
    const account = await stripe.accounts.retrieve(connectId)

    if (!account.payouts_enabled) {
      return json({
        error: 'Stripe has not enabled payouts on your account yet. Open Stripe setup and finish verification, then sync.',
        code: 'PAYOUTS_NOT_ENABLED',
        details_submitted: account.details_submitted,
      }, 400)
    }

    const totalDebit = amount + Math.max(0, fee)
    
    let activeTable = 'blogger_stats'
    if (profile.artist_mode_active) activeTable = 'artist_stats'
    else if (profile.creator_mode_active) activeTable = 'creator_stats'
    else if (profile.gamer_mode_active) activeTable = 'gamer_stats'

    const { data: stats } = await supabaseAdmin
      .from(activeTable)
      .select('current_balance')
      .eq('user_id', user.id)
      .maybeSingle()

    const balance = Number(stats?.current_balance ?? 0)
    if (balance < totalDebit) {
      return json({ error: 'Insufficient settled balance for withdrawal' }, 400)
    }

    const amountCents = Math.round(amount * 100)
    if (amountCents < 100) {
      return json({ error: 'Amount too small for Stripe payout' }, 400)
    }

    const stripeBalance = await stripe.balance.retrieve({ stripeAccount: connectId })
    const availableUsd =
      stripeBalance.available.find((b) => b.currency === 'usd')?.amount ?? 0

    if (availableUsd < amountCents) {
      try {
        await stripe.transfers.create({
          amount: amountCents,
          currency: 'usd',
          destination: connectId,
          metadata: { userId: user.id, purpose: 'twinworld_creator_payout' },
        })
      } catch (transferErr) {
        console.error('[execute-creator-payout] transfer failed:', transferErr?.message)
        return json({
          error:
            'Platform payout balance is insufficient to fund this transfer. Contact support or try again later.',
          code: 'INSUFFICIENT_PLATFORM_BALANCE',
        }, 502)
      }
    }

    const payoutParams: Stripe.PayoutCreateParams = {
      amount: amountCents,
      currency: 'usd',
      metadata: {
        userId: user.id,
        payout_method,
        app: 'twinworld',
      },
    }

    if (payout_method === 'instant') {
      payoutParams.method = 'instant'
    }

    let payout: Stripe.Payout
    try {
      payout = await stripe.payouts.create(payoutParams, { stripeAccount: connectId })
    } catch (payoutErr) {
      const msg = payoutErr?.message || 'Stripe payout failed'
      console.error('[execute-creator-payout] payout failed:', msg)
      if (payout_method === 'instant' && /instant/i.test(msg)) {
        return json({
          error:
            'Instant Pay is not available for your bank yet. Try standard payout (1–3 business days).',
          code: 'INSTANT_NOT_AVAILABLE',
        }, 400)
      }
      return json({ error: msg, code: 'STRIPE_PAYOUT_FAILED' }, 400)
    }

    const { data: ledgerSuccess, error: rpcError } = await supabaseAdmin.rpc(
      'withdraw_active_mode_earnings',
      {
        p_user_id: user.id,
        p_amount: amount,
        p_payout_method: payout_method,
        p_fee: fee,
        p_stripe_payout_id: payout.id,
      }
    )

    if (rpcError || ledgerSuccess !== true) {
      console.error(
        '[execute-creator-payout] ledger RPC failed after Stripe payout:',
        rpcError?.message,
        'success=',
        ledgerSuccess
      )
      return json({
        error:
          'Stripe payout was created but the app ledger failed to update. Support has been notified — do not retry.',
        code: 'LEDGER_SYNC_FAILED',
        stripe_payout_id: payout.id,
      }, 500)
    }

    const { data: ledgerRow } = await supabaseAdmin
      .from('wallet_transactions')
      .select('id')
      .eq('user_id', user.id)
      .filter('metadata->>stripe_payout_id', 'eq', payout.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    await supabaseAdmin
      .from('profiles')
      .update({
        payouts_enabled: true,
        stripe_details_submitted: Boolean(account.details_submitted),
      })
      .eq('id', user.id)

    console.log(
      `[execute-creator-payout] payout=${payout.id} user=${user.id.slice(0, 8)}… method=${payout_method} status=${payout.status}`
    )

    return json({
      success: true,
      transaction_id: ledgerRow?.id ?? null,
      stripe_payout_id: payout.id,
      stripe_status: payout.status,
      payout_method,
      payout_amount: amount,
      fee,
      total_debit: totalDebit,
      arrival_date: payout.arrival_date ?? null,
      message:
        payout_method === 'instant'
          ? 'Instant payout submitted to Stripe. Funds typically arrive within minutes if your bank supports it.'
          : 'Standard payout submitted. Funds usually arrive in 1–3 business days.',
    })
  } catch (error) {
    console.error('[execute-creator-payout]', error?.message || error)
    return json({ error: error?.message || 'Payout failed' }, 400)
  }
})

function json(payload: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
