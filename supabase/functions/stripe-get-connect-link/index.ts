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
    const { refresh_url, return_url } = await req.json()
    
    // Get user from JWT
    const authHeader = req.headers.get('Authorization')
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader ?? '' } } }
    )
    
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser()
    if (authError || !user) {
      console.error('❌ Auth Error:', authError?.message || 'No user found')
      throw new Error('Unauthorized')
    }

    const userId = user.id
    const email = user.email

    // 1. Check if user already has a Stripe Connect ID
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('stripe_connect_id')
      .eq('id', userId)
      .single()

    if (profileError) {
      console.error('❌ Profile Query Failed:', profileError.message)
      return new Response(JSON.stringify({
        code: 'PROFILE_QUERY_FAILED',
        details: profileError.message
      }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    let stripeConnectId = profile?.stripe_connect_id

    if (!stripeConnectId) {
      // For this specific function, we create it if missing, 
      // but we add a log for tracing.
      console.log('🏦 No Stripe ID found. Initiating manifest creation...')
    }
      console.log('🏦 Creating Stripe Express account...')
      const accountParams: any = {
        type: 'express',
        metadata: { userId },
      }
      if (email) accountParams.email = email
      
      const account = await stripe.accounts.create(accountParams)
      stripeConnectId = account.id
      console.log(`✅ Stripe Account Created: ${stripeConnectId}`)

      // Store the new ID in the profile
      await supabaseClient
        .from('profiles')
        .update({ stripe_connect_id: stripeConnectId })
        .eq('id', userId)
    } else {
      console.log(`🏦 Using existing Stripe account: ${stripeConnectId}`)
    }

    // 2. Create an Account Link for onboarding
    const accountLink = await stripe.accountLinks.create({
      account: stripeConnectId,
      refresh_url: refresh_url || 'https://twinworld.tech/reauth',
      return_url: return_url || 'https://twinworld.tech/wallet',
      type: 'account_onboarding',
    })

    return new Response(
      JSON.stringify({ url: accountLink.url, accountId: account.id }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    console.error('❌ Edge Function Error:', error)
    return new Response(
      JSON.stringify({ 
        error: error.message,
        details: error.stack,
        timestamp: new Date().toISOString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
