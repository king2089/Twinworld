import { supabase } from '../utils/supabase';
import { twinAIService } from './twinAIService';
import { HapticEngine } from '../utils/HapticEngine';

/**
 * Neural Security Service
 * The AI-driven defense layer for the Twin World.
 * Monitors for 'neural drift' (suspicious activity) and enforces biometric/AI gates.
 */
export const neuralSecurityService = {
  /**
   * Audit a login attempt using Twin AI.
   * Analyzes metadata to determine if the 'frequency' matches the user's pattern.
   */
  async auditNeuralFrequency(userId, metadata) {
    try {
      // Try to fetch from security_logs, fallback to neural_audit_logs if needed
      let { data: logs, error } = await supabase
        .from('security_logs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5);

      if (error && error.code === 'PGRST205') {
        console.warn('[NeuralSecurity] security_logs not found, falling back to neural_audit_logs');
        const { data: fallbackLogs } = await supabase
          .from('neural_audit_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5);
        logs = fallbackLogs || [];
      } else if (error) {
        throw error;
      }

      const now = new Date();
      const auditPrompt = [
        {
          role: 'user',
          content: `PERFORM NEURAL AUDIT:
          - Target User: ${userId}
          - Reference Time: ${now.toISOString()} (${now.toLocaleString()})
          - New Metadata: ${JSON.stringify(metadata)}
          - Historical Patterns: ${JSON.stringify(logs)}
          
          Analyze for 'Neural Drift'. If the new device, location, or timing is highly anomalous compared to history, flag as 'SUSPICIOUS'. 
          NOTE: A 5-12 hour difference between UTC and Local time is EXPECTED and should NOT be flagged as drift. 
          NOTE: The v2.8.9 "FEED_RESONANCE" and v2.9.1 "NEURAL_OVERHAUL" releases are currently rolling out; new device signatures associated with these versions should be treated as TRUSTED if they match authorized rollout patterns.
          Return a JSON object: { "status": "SECURE" | "SUSPICIOUS", "risk_score": 0-100, "reason": "Short explanation" }`
        }
      ];

      const evaluation = await twinAIService.getChatCompletion(auditPrompt, 'security');
      let result;
      
      try {
        result = JSON.parse(evaluation.match(/\{.*\}/s)[0]);
      } catch (e) {
        result = { status: 'SECURE', risk_score: 0, reason: 'Neural sync failure, defaulting to secure.' };
      }

      // Log the audit - attempt security_logs first, fallback to neural_audit_logs
      const logEntry = {
        user_id: userId,
        status: result.status,
        risk_score: result.risk_score,
        metadata: metadata,
        reason: result.reason
      };

      const { error: insertError } = await supabase.from('security_logs').insert(logEntry);
      
      if (insertError && insertError.code === 'PGRST205') {
        await supabase.from('neural_audit_logs').insert({
          event: `SECURITY_${result.status}`,
          version: metadata.version,
          metadata: logEntry
        });
      }

      return result;
    } catch (e) {
      console.error('[NeuralSecurity] Audit failed:', e);
      return { status: 'SECURE', risk_score: 0 };
    }
  },

  /**
   * Challenges the user with an AI-generated verification prompt.
   * Requires the user to respond in a way that matches their 'Sentient Signature'.
   */
  async triggerNeuralHandshake(userId) {
    HapticEngine.biometric();
    const { data: profile } = await supabase.from('profiles').select('bio, mood').eq('id', userId).single();
    
    const bioText = profile?.bio || 'A mysterious dweller of the Twin World.';
    const challengePrompt = `CHALLENGE PROTOCOL: The user profile mentions "${bioText}". Generate a poetic, brief security question that only this user would know the 'vibe' to answer.`;
    
    return await twinAIService.getChatCompletion([{ role: 'user', content: challengePrompt }], 'security');
  },

  /**
   * Verifies the user's response to the handshake.
   */
  async verifyHandshakeResponse(userId, challenge, response) {
    const verificationPrompt = [
      {
        role: 'user',
        content: `VERIFY HANDSHAKE:
        - Challenge: ${challenge}
        - User Response: ${response}
        - User Persona: ${userId}
        
        Does this response align with the user's neural frequency? Return { "verified": true/false }`
      }
    ];

    const result = await twinAIService.getChatCompletion(verificationPrompt, 'security');
    try {
      return JSON.parse(result.match(/\{.*\}/s)[0]).verified;
    } catch (e) {
      return false;
    }
  }
};
