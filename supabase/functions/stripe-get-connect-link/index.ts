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

async function syncStripeAccount(
  stripeConnectId: string,
  userId: string,
  supabaseAdmin: ReturnType<typeof createClient>
) {
  let account = await stripe.accounts.retrieve(stripeConnectId)

  const transfersStatus = account.capabilities?.transfers
  if (transfersStatus !== 'active' && transfersStatus !== 'pending') {
    try {
      account = await stripe.accounts.update(stripeConnectId, {
        metadata: { ...account.metadata, userId },
        capabilities: {
          transfers: { requested: true },
          card_payments: { requested: true },
        },
      })
    } catch (capErr) {
      console.warn('[stripe-connect] capability request skipped:', capErr?.message)
    }
  } else if (account.metadata?.userId !== userId) {
    account = await stripe.accounts.update(stripeConnectId, {
      metadata: { ...account.metadata, userId },
    })
  }

  const details_submitted = Boolean(account.details_submitted)
  const payouts_enabled =
    Boolean(account.payouts_enabled) || account.capabilities?.transfers === 'active'
  const currently_due = account.requirements?.currently_due ?? []
  const pending_verification = account.requirements?.pending_verification ?? []

  const { error: updateError } = await supabaseAdmin
    .from('profiles')
    .update({
      stripe_connect_id: account.id,
      payouts_enabled,
      stripe_details_submitted: details_submitted,
    })
    .eq('id', userId)

  if (updateError) throw updateError

  return {
    linked: true,
    stripe_connect_id: account.id,
    payouts_enabled,
    stripe_details_submitted: details_submitted,
    details_submitted,
    charges_enabled: Boolean(account.charges_enabled),
    transfers_status: account.capabilities?.transfers ?? null,
    currently_due,
    pending_verification,
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json().catch(() => ({}))
    const { refresh_url, return_url, sync_only } = body

    const authHeader = req.headers.get('Authorization')
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader ?? '' } } }
    )

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser()
    if (authError || !user) {
      console.error('❌ Auth Error:', authError?.message || 'No user found')
      throw new Error('Unauthorized')
    }

    const userId = user.id
    const email = user.email

    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('stripe_connect_id')
      .eq('id', userId)
      .single()

    if (profileError) {
      console.error('[stripe-get-connect-link] Profile query failed')
      return new Response(JSON.stringify({
        code: 'PROFILE_QUERY_FAILED',
        error: 'Could not load profile for Stripe Connect',
      }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    let stripeConnectId = profile?.stripe_connect_id

    if (sync_only) {
      if (!stripeConnectId) {
        return new Response(
          JSON.stringify({
            linked: false,
            payouts_enabled: false,
            stripe_details_submitted: false,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
      const synced = await syncStripeAccount(stripeConnectId, userId, supabaseAdmin)
      return new Response(JSON.stringify(synced), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    if (!stripeConnectId) {
      const accountParams: Record<string, unknown> = {
        type: 'express',
        metadata: { userId },
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
      }
      if (email) accountParams.email = email

      const account = await stripe.accounts.create(accountParams)
      stripeConnectId = account.id

      await supabaseAdmin
        .from('profiles')
        .update({
          stripe_connect_id: stripeConnectId,
          payouts_enabled: Boolean(account.payouts_enabled),
          stripe_details_submitted: Boolean(account.details_submitted),
        })
        .eq('id', userId)
    } else {
      await syncStripeAccount(stripeConnectId, userId, supabaseAdmin)
    }

    const accountLink = await stripe.accountLinks.create({
      account: stripeConnectId,
      refresh_url: refresh_url || 'https://twinmobile.tech/stripe/reauth',
      return_url: return_url || 'https://twinmobile.tech/stripe/return',
      type: 'account_onboarding',
    })

    const synced = await syncStripeAccount(stripeConnectId, userId, supabaseAdmin)

    return new Response(
      JSON.stringify({ url: accountLink.url, accountId: stripeConnectId, ...synced }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    console.error('[stripe-get-connect-link] Error:', error?.message || error)
    return new Response(
      JSON.stringify({
        error: error?.message || 'Stripe Connect link failed',
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
