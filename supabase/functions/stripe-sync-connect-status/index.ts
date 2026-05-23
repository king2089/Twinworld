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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader ?? '' } } }
    )

    const { data: { user }, error: authError } = await supabaseUser.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: profile, error: profileError } = await supabaseUser
      .from('profiles')
      .select('stripe_connect_id')
      .eq('id', user.id)
      .single()

    if (profileError) throw new Error('Could not load profile')

    if (!profile?.stripe_connect_id) {
      return new Response(
        JSON.stringify({
          linked: false,
          payouts_enabled: false,
          stripe_details_submitted: false,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let account = await stripe.accounts.retrieve(profile.stripe_connect_id)
    const transfersStatus = account.capabilities?.transfers

    if (transfersStatus !== 'active' && transfersStatus !== 'pending') {
      try {
        account = await stripe.accounts.update(account.id, {
          metadata: { ...account.metadata, userId: user.id },
          capabilities: {
            transfers: { requested: true },
            card_payments: { requested: true },
          },
        })
      } catch (capErr) {
        console.warn('[stripe-sync] capability request skipped:', capErr?.message)
      }
    } else if (account.metadata?.userId !== user.id) {
      account = await stripe.accounts.update(account.id, {
        metadata: { ...account.metadata, userId: user.id },
      })
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const details_submitted = Boolean(account.details_submitted)
    const payouts_enabled =
      Boolean(account.payouts_enabled) || account.capabilities?.transfers === 'active'

    const { error: updateError } = await supabaseAdmin
      .from('profiles')
      .update({
        stripe_connect_id: account.id,
        payouts_enabled,
        stripe_details_submitted: details_submitted,
      })
      .eq('id', user.id)

    if (updateError) throw updateError

    const currentlyDue = account.requirements?.currently_due ?? []
    const pendingVerification = account.requirements?.pending_verification ?? []

    console.log(
      `[stripe-sync] user=${user.id.slice(0, 8)}… payouts=${payouts_enabled} details=${details_submitted} transfers=${account.capabilities?.transfers}`
    )

    return new Response(
      JSON.stringify({
        linked: true,
        stripe_connect_id: account.id,
        payouts_enabled,
        stripe_details_submitted: details_submitted,
        details_submitted,
        charges_enabled: Boolean(account.charges_enabled),
        transfers_status: account.capabilities?.transfers ?? null,
        currently_due: currentlyDue,
        pending_verification: pendingVerification,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('[stripe-sync-connect-status]', error?.message || error)
    return new Response(
      JSON.stringify({ error: error?.message || 'Stripe sync failed' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
