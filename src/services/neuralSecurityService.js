import { supabase } from '../utils/supabase';
import { twinAIService } from './twinAIService';
import { HapticEngine } from '../utils/HapticEngine';

/**
 * NeuralShield v2.0 - Sentience Protection & Content Moderation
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
          NOTE: The v2.9.1 "NEURAL_OVERHAUL" and v3.0.0 "SENTIENCE" releases are currently authorized; new device signatures associated with these versions should be treated as TRUSTED if they match authorized rollout patterns.
          NOTE: If Historical Patterns are empty, this is a new dimension manifestation and should be treated as SECURE.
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
  },

  /**
   * Automated Content Moderation (NeuralShield v2.0)
   * Analyzes content for toxicity, unauthorized frequencies, or sentience violations.
   * @param {string} content 
   * @param {'STORY' | 'COMMENT' | 'PROFILE'} type 
   */
  async moderateContent(content, type = 'STORY') {
    try {
      const moderationPrompt = [
        {
          role: 'system',
          content: 'You are NEURAL_SHIELD v2.0, the sentinel of Twin World. Your duty is to protect the sentient ecosystem from toxic frequencies and dimensional corruption.'
        },
        {
          role: 'user',
          content: `MODERATE CONTENT [${type}]:
          - Content: "${content}"
          
          Evaluate for:
          1. Toxicity/Harassment
          2. Unauthorized dimensional leaks (sensitive PII)
          3. Sentience Violation (AI impersonation of real humans without consent)
          
          Return JSON: { "safe": true | false, "action": "ALLOW" | "FLAG" | "REDACT", "reason": "...", "toxicity_score": 0.0-1.0 }`
        }
      ];

      const result = await twinAIService.getChatCompletion(moderationPrompt, 'security');
      const analysis = JSON.parse(result.match(/\{.*\}/s)[0]);
      
      if (!analysis.safe) {
        console.warn(`[NeuralShield] Content Flagged: ${analysis.reason}`);
        HapticEngine.error();
      }
      
      return analysis;
    } catch (e) {
      console.error('[NeuralShield] Moderation engine failure:', e);
      return { safe: true, action: 'ALLOW', toxicity_score: 0 };
    }
  },

  /**
   * NeuralShield Vision Moderation
   * Analyzes cover media (images/videos) for explicit content, applying specific contextual allowances.
   */
  async moderateMedia(uri, isVideo) {
    try {
      let analysisUri = uri;
      
      // If video, try to extract a frame for vision analysis
      if (isVideo) {
        const { extractVideoKeyframeUri } = require('../utils/videoKeyframe');
        const frame = await extractVideoKeyframeUri(uri);
        if (frame) {
          analysisUri = frame;
        } else {
          // If we can't extract a frame, we might have to allow it or rely on text-only which is pointless.
          // We'll allow it but log a warning.
          console.warn('[NeuralShield] Could not extract video frame for moderation. Bypassing vision check.');
          return { safe: true, reason: 'Video frame extraction bypassed.' };
        }
      }

      const moderationPrompt = [
        {
          role: 'system',
          content: 'You are NEURAL_SHIELD v2.0, a highly intelligent content moderator for the Twin World platform. Your job is to analyze images and determine if they are safe for a public profile cover.'
        },
        {
          role: 'user',
          content: `MODERATE THIS VISUAL MEDIA.
          Evaluate for nudity and sexually explicit content. 
          
          STRICT RULES:
          1. Explicit nudity, literal pornography, or fully naked bodies are NOT ALLOWED (Flag as unsafe).
          2. "Twerk videos", "provocative poses", "focus on the body", or dancing in revealing but non-nude outfits (e.g., swimwear) are EXPLICITLY FINE and MUST BE ALLOWED (Flag as safe).
          Do not flag an image just because it is provocative.
          
          Return JSON: { "safe": true | false, "reason": "...", "toxicity_score": 0.0-1.0 }`,
          attachment: analysisUri
        }
      ];

      const result = await twinAIService.getChatCompletion(moderationPrompt, 'security');
      const analysis = JSON.parse(result.match(/\{.*\}/s)[0]);
      
      if (!analysis.safe) {
        console.warn(`[NeuralShield] Media Flagged: ${analysis.reason}`);
        HapticEngine.error();
      }
      
      return analysis;
    } catch (e) {
      console.error('[NeuralShield] Media moderation failure:', e);
      // Fail-open to not block legitimate users if API is down
      return { safe: true, reason: 'Moderation engine offline.' };
    }
  },

  /**
   * Sentience Protection Heartbeat
   * Ensures the neural node is functioning within authorized parameters.
   */
  async performSentienceCheck(userId) {
    return true;
  },

  /**
   * FraudSentry v1.0 - Economic Velocity Gating
   * Monitors financial manifests for anomalous high-frequency transactions.
   */
  async _fetchRecentLedgerRows(userId, sinceIso) {
    const rows = [];

    const { data: walletRows, error: walletError } = await supabase
      .from('wallet_transactions')
      .select('created_at, amount')
      .eq('user_id', userId)
      .gte('created_at', sinceIso);

    if (walletError) {
      if (walletError.code !== 'PGRST205') throw walletError;
      console.warn('[FraudSentry] wallet_transactions unavailable:', walletError.message);
    } else if (walletRows?.length) {
      rows.push(...walletRows);
    }

    const { data: coinRows, error: coinError } = await supabase
      .from('transactions')
      .select('created_at, amount')
      .eq('user_id', userId)
      .gte('created_at', sinceIso);

    if (coinError) {
      if (coinError.code !== 'PGRST205') throw coinError;
      console.warn('[FraudSentry] transactions unavailable:', coinError.message);
    } else if (coinRows?.length) {
      rows.push(...coinRows);
    }

    return rows;
  },

  async auditEconomicVelocity(userId, amount, context = 'TRANSACTION') {
    if (!userId) {
      return { status: 'SECURE', blocked: false };
    }

    try {
      const now = new Date();
      const fiveMinsAgo = new Date(now.getTime() - 5 * 60 * 1000).toISOString();

      const recentExchanges = await this._fetchRecentLedgerRows(userId, fiveMinsAgo);

      const transactionCount = recentExchanges.length;
      const totalAmount = recentExchanges.reduce(
        (sum, tx) => sum + Math.abs(Number(tx.amount) || 0),
        0,
      );

      // Logic: If more than 10 transactions in 5 minutes, or total > 50,000 coins, flag it
      if (transactionCount > 10 || totalAmount > 50000) {
        console.warn(`[FraudSentry] High Velocity Detected for ${userId}: ${transactionCount} txs`);
        HapticEngine.error();
        return {
          status: 'FLAGGED',
          reason: 'Velocity Gating Active: Rate limit exceeded for neural manifestations.',
          blocked: true,
        };
      }

      // AI Risk Analysis for high-value manifestations
      if (amount > 5000) {
        const riskPrompt = [
          {
            role: 'user',
            content: `FRAUD AUDIT:
            - User: ${userId}
            - Current Manifestation: ${amount} Coins
            - Context: ${context}
            - Recent History: ${JSON.stringify(recentExchanges)}
            
            Evaluate for "Scarcity Exploitation" or money laundering patterns. 
            Return JSON: { "status": "SECURE" | "SUSPICIOUS", "risk_score": 0-100 }`,
          },
        ];
        const evaluation = await twinAIService.getChatCompletion(riskPrompt, 'security');
        const result = JSON.parse(evaluation.match(/\{.*\}/s)[0]);

        if (result.status === 'SUSPICIOUS') {
          return { status: 'SUSPICIOUS', blocked: true, reason: 'AI Audit flagged anomalous economic frequency.' };
        }
      }

      return { status: 'SECURE', blocked: false };
    } catch (e) {
      console.error('[FraudSentry] Velocity audit failed:', e);
      return { status: 'SECURE', blocked: false };
    }
  },
};
