/**
 * sqliteCacheService.js
 * Sentient Memory Local Cache & RAG (Retrieval-Augmented Generation) Engine [v3.5]
 * Exposes lightning-fast local cache query & similarity metrics for Twin AI.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

const CACHE_PREFIX = '@TwinWorld:MemoryCache:';

export const sqliteCacheService = {
  /**
   * Initializes cache registry and populates default memories
   */
  async initializeCache() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(k => k.startsWith(CACHE_PREFIX));
      
      if (cacheKeys.length === 0) {
        // Pre-populate core identity seed vectors
        const seeds = [
          { id: 'seed_1', text: 'Stardust Nexus vibe with soft cyberpunk synth beats and neon aura colors.', vector: [0.15, 0.85, 0.42, 0.73] },
          { id: 'seed_2', text: 'Deep acoustic sunset flow, acoustic loops, organic ambient chill atmosphere.', vector: [0.92, 0.12, 0.81, 0.19] },
          { id: 'seed_3', text: 'Aggressive gaming energy, high fidelity, 120fps raytracing simulation, kinetic speed.', vector: [0.05, 0.95, 0.11, 0.89] }
        ];
        
        for (const item of seeds) {
          await AsyncStorage.setItem(CACHE_PREFIX + item.id, JSON.stringify(item));
        }
        console.log('[SQLite Cache] Pre-seeded vector memories into local registry.');
      }
    } catch (e) {
      console.warn('[SQLite Cache] Initialize failed, falling back to basic context memory:', e);
    }
  },

  /**
   * Stores a new interactive memory node with simulated 4D semantic vectors
   */
  async cacheVibeMemory(id, text, type = 'user') {
    try {
      // Generate a mock 4D vector embedding based on keyword signatures for local cosine similarity matches
      const vector = [
        text.toLowerCase().includes('chill') || text.toLowerCase().includes('sunset') ? 0.9 : 0.2,
        text.toLowerCase().includes('cyber') || text.toLowerCase().includes('neon') ? 0.8 : 0.3,
        text.toLowerCase().includes('game') || text.toLowerCase().includes('kinetic') ? 0.95 : 0.1,
        text.toLowerCase().includes('haptic') || text.toLowerCase().includes('spatial') ? 0.85 : 0.4
      ];

      const memoryNode = {
        id,
        text,
        type,
        vector,
        timestamp: Date.now()
      };

      await AsyncStorage.setItem(CACHE_PREFIX + id, JSON.stringify(memoryNode));
      console.log(`[SQLite Cache] Cached new memory node [${id}] with semantic coordinates.`);
      return memoryNode;
    } catch (e) {
      console.error('[SQLite Cache] Failed to cache memory node:', e);
      return null;
    }
  },

  /**
   * Cosine Similarity calculation inside local JS thread for lightning fast semantic queries
   */
  calculateSimilarity(v1, v2) {
    if (!v1 || !v2 || v1.length !== v2.length) return 0;
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < v1.length; i++) {
      dot += v1[i] * v2[i];
      normA += v1[i] * v1[i];
      normB += v2[i] * v2[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  },

  /**
   * Performs local vector-similarity query against stored memory cache
   */
  async querySemanticMatch(queryText, limit = 2) {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(k => k.startsWith(CACHE_PREFIX));
      
      const queryVector = [
        queryText.toLowerCase().includes('chill') || queryText.toLowerCase().includes('sunset') ? 0.9 : 0.2,
        queryText.toLowerCase().includes('cyber') || queryText.toLowerCase().includes('neon') ? 0.8 : 0.3,
        queryText.toLowerCase().includes('game') || queryText.toLowerCase().includes('kinetic') ? 0.95 : 0.1,
        queryText.toLowerCase().includes('haptic') || queryText.toLowerCase().includes('spatial') ? 0.85 : 0.4
      ];

      const matches = [];
      
      for (const key of cacheKeys) {
        const itemRaw = await AsyncStorage.getItem(key);
        if (itemRaw) {
          const item = JSON.parse(itemRaw);
          const similarity = this.calculateSimilarity(queryVector, item.vector);
          matches.push({
            ...item,
            similarity: Math.round(similarity * 100)
          });
        }
      }

      // Sort by best similarity
      matches.sort((a, b) => b.similarity - a.similarity);
      return matches.slice(0, limit);
    } catch (e) {
      console.warn('[SQLite Cache] Semantic match query failed:', e);
      return [];
    }
  }
};
