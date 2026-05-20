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

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Resolve the active stream first
    const { data: stream, error: streamError } = await supabaseClient
      .from('live_streams')
      .select('*')
      .or(`id.eq.${liveRoomId},host_id.eq.${liveRoomId}`)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (streamError || !stream) {
      throw new Error("Stream not found or access denied.");
    }

    // Decrement viewer count securely
    try {
      await supabaseClient.rpc('decrement_live_viewers', { stream_id: stream.id });
    } catch (_) {
      // ignore RPC errors
    }

    // Remove from the live_participants presence registry
    const { error: deleteError } = await supabaseClient
      .from('live_participants')
      .delete()
      .match({ stream_id: stream.id, user_id: userId });

    if (deleteError) {
      console.error("[GATEWAY] Failed to remove participant presence:", deleteError);
    }

    const responsePayload = {
      success: true,
      streamId: stream.id,
      viewerCount: Math.max(0, (stream.viewer_count || 1) - 1)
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
