import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { liveRoomId, userId } = await req.json()

    if (!liveRoomId || !userId) {
      throw new Error("Missing required parameters")
    }

    // Generate a real Agora RTC token via the token server
    let rtcToken = '';
    try {
      const tokenRes = await fetch(
        `${Deno.env.get('SUPABASE_URL')}/functions/v1/agora-token`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_ANON_KEY')}`,
          },
          body: JSON.stringify({
            channelName: `live_${liveRoomId}`,
            uid: 0,
            role: 'audience',
          }),
        }
      );
      if (tokenRes.ok) {
        const tokenData = await tokenRes.json();
        rtcToken = tokenData.token || '';
      }
    } catch (tokenErr) {
      console.warn('[join-live] Token fetch failed, using empty token:', tokenErr.message);
    }
    
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )
    
    // Increment viewer count for the stream
    try {
      await supabaseClient.rpc('increment_live_viewers', { stream_id: liveRoomId });
    } catch (_) {
      // ignore errors if rpc doesn't exist
    }
      
    // Fetch current stream info and host profile to control access entirely from the backend
    const { data: stream, error: streamError } = await supabaseClient
      .from('live_streams')
      .select('*, profiles:host_id(*)')
      .or(`id.eq.${liveRoomId},host_id.eq.${liveRoomId}`)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (streamError || !stream) {
      throw new Error("Stream not found or access denied.");
    }
    
    if (stream.status === 'ended') {
      throw new Error("This live dimension has ended.");
    }

    // Log user presence in the live_participants registry
    const { error: upsertError } = await supabaseClient
      .from('live_participants')
      .upsert({
        stream_id: stream.id,
        user_id: userId,
        role: userId === stream.host_id ? 'host' : 'viewer',
        joined_at: new Date().toISOString()
      }, { onConflict: 'stream_id,user_id' });

    if (upsertError) {
      console.error("[GATEWAY] Failed to log participant presence:", upsertError);
    }

    const responsePayload = {
      rtcToken: rtcToken,
      channel: stream.channel_name || `live_${liveRoomId}`,
      channelName: stream.channel_name || `live_${liveRoomId}`,
      streamId: stream.id,
      viewerCount: (stream.viewer_count || 0) + 1,
      hostId: stream.host_id,
      role: "audience",
      liveActive: true,
      hostProfile: stream.profiles
    };

    return new Response(
      JSON.stringify(responsePayload),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 }
    )
  }
})
