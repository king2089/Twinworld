/**
 * Game Forge — OpenAI Responses API (gpt-5.5 + high reasoning) via Supabase Edge.
 */

import { supabase } from '../utils/supabase';
import { compileGameLocally, normalizeCompiledGame } from '../utils/gameForgeCompiler';

export async function compileGameWithAI(prompt, { history = [] } = {}) {
  const trimmed = String(prompt || '').trim();
  if (!trimmed) {
    throw new Error('Prompt is required.');
  }

  const recentHistory = (history || [])
    .filter((m) => m?.text && (m.sender === 'user' || m.sender === 'ai'))
    .slice(-6)
    .map((m) => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      text: String(m.text).slice(0, 500),
    }));

  const { data, error } = await supabase.functions.invoke('game-forge-compile', {
    body: { prompt: trimmed, history: recentHistory },
  });

  if (error) {
    throw new Error(error.message || 'Game Forge compile request failed.');
  }
  if (data?.error) {
    throw new Error(data.error);
  }

  const game = normalizeCompiledGame(data?.game, trimmed);
  const reply =
    typeof data?.reply === 'string' && data.reply.trim()
      ? data.reply.trim()
      : `Manifestation complete. Dimension calibrated to "${game.title}" (${game.type} mode).`;

  return { game, reply, source: data?.source || 'openai', model: data?.model };
}

export function compileGameWithFallback(prompt, options = {}) {
  try {
    return compileGameWithAI(prompt, options);
  } catch (e) {
    console.warn('[GameForge] AI compile unavailable:', e?.message);
    return Promise.resolve(compileGameLocally(prompt));
  }
}
