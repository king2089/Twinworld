import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const payload = await req.json()
    console.log('[Neural Push] Payload received:', JSON.stringify(payload, null, 2))

    let userId, type, message, metadata, actorId, title;

    // Handle Supabase Webhook format (used by pg_net)
    if (payload.record && payload.table === 'notifications') {
      userId = payload.record.user_id
      type = payload.record.type
      message = payload.record.message
      metadata = payload.record.metadata
      actorId = payload.record.actor_id
      title = payload.record.title || payload.record.metadata?.push_title
    } else {
      // Fallback to direct call format
      userId = payload.to
      type = payload.type || 'default'
      message = payload.body || payload.message
      metadata = payload.data || {}
      title = payload.title
      
      // If 'to' looks like an Expo token, use it directly
      if (typeof userId === 'string' && userId.startsWith('ExponentPushToken')) {
        return await sendToExpo(userId, title || 'Twin World', message, metadata)
      }
    }

    if (!userId) {
      throw new Error('Missing recipient userId')
    }

    // 1. Get recipient's push token
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', userId)
      .single()

    if (profileError || !profile?.push_token) {
      console.log(`[Neural Push] No push token found for user ${userId}. Skipping push.`)
      return new Response(JSON.stringify({ skipped: 'No token' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      })
    }

    // 2. Map type to Title (Fallback if not provided)
    if (!title) {
      title = 'Twin World'
      switch (type) {
        case 'like': title = 'New Neural Like ❤️'; break;
        case 'comment': title = 'New Neural Comment 💬'; break;
        case 'share': title = 'Video Shared 🚀'; break;
        case 'milestone': title = 'Achievement Unlocked 🏆'; break;
        case 'unlock': title = 'New Access Granted 💎'; break;
        case 'gift': title = 'Neural Gift Transmitted 🎁'; break;
        case 'message': title = 'New Message ✉️'; break;
      }
    }

    return await sendToExpo(profile.push_token, title, message, metadata)

  } catch (error) {
    console.error('[Neural Push] Error:', error.message)
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})

async function sendToExpo(to: string, title: string, body: string, data: any) {
  // Hardening: Ensure metadata includes essential fields for deep linking
  const payloadData = {
    ...data,
    _displayInForeground: true, // Expo specific hint
  };

  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to,
      title,
      body,
      data: payloadData,
      sound: 'default',
      priority: 'high',
      channelId: 'default', // Android Hardening: Matches notificationService.js
    }),
  })

  const result = await response.json()
  console.log('[Neural Push] Expo Response:', JSON.stringify(result))
  
  return new Response(
    JSON.stringify(result),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    }
  )
}
