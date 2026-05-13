import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import * as jose from "https://deno.land/x/jose@v4.14.4/index.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const rawKey = Deno.env.get('APPLE_MUSIC_PRIVATE_KEY')
    const keyId = Deno.env.get('APPLE_MUSIC_KEY_ID')
    const teamId = Deno.env.get('APPLE_MUSIC_TEAM_ID')

    if (!rawKey || !keyId || !teamId) {
      throw new Error('Apple Music configuration triad incomplete in vault.')
    }

    // High-Fidelity Key Cleaning: Normalizing whitespace and headers
    let cleanKey = rawKey
      .replace(/\\n/g, '\n')
      .replace(/"/g, '')
      .trim();

    if (!cleanKey.includes('-----BEGIN PRIVATE KEY-----')) {
      cleanKey = `-----BEGIN PRIVATE KEY-----\n${cleanKey}\n-----END PRIVATE KEY-----`;
    }

    // Neural Manifestation: Generating High-Fidelity JWT
    const privateKey = await jose.importPKCS8(cleanKey, 'ES256')
    
    const jwt = await new jose.SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: keyId })
      .setIssuer(teamId)
      .setIssuedAt()
      .setExpirationTime('48h') // Extended manifestation to 48 hours for stability
      .sign(privateKey)

    console.log(`[Neural Generator] Successfully manifested token for Key: ${keyId}`)

    return new Response(
      JSON.stringify({ token: jwt }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
        status: 200 
      }
    )
  } catch (error) {
    console.error('[Neural Generator] Manifestation Failure:', error.message)
    return new Response(
      JSON.stringify({ 
        error: 'Neural Manifestation Failed',
        details: error.message 
      }), 
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
