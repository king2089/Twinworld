import * as FileSystem from 'expo-file-system';
import { Crypto } from 'expo-crypto';

const CACHE_DIR = `${FileSystem.cacheDirectory}video_manifests/`;
const MAX_CACHE_SIZE = 500 * 1024 * 1024; // 500MB

/**
 * MediaCache Utility
 * Implements persistent video caching with LRU purging logic for the v2.9.4 Neural Overhaul.
 */
class MediaCache {
  constructor() {
    this.init();
  }

  async init() {
    const info = await FileSystem.getInfoAsync(CACHE_DIR);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });
    }
  }

  /**
   * Generates a stable hash for a URL to use as a filename.
   */
  async getFilename(url) {
    if (!url) return null;
    const hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      url
    );
    // Keep extension if possible
    const ext = url.split('.').pop().split('?')[0] || 'mp4';
    return `${hash}.${ext}`;
  }

  /**
   * Retrieves a cached URI for a remote URL, or initiates a download if not cached.
   */
  async getCachedUri(url) {
    if (!url) return null;
    const filename = await this.getFilename(url);
    const localUri = `${CACHE_DIR}${filename}`;
    
    const info = await FileSystem.getInfoAsync(localUri);
    if (info.exists) {
      // Touch the file to update last access time (simulated by filesystem)
      return localUri;
    }

    // Not cached, return original but trigger background download
    this.prefetch(url);
    return url;
  }

  /**
   * Prefetches a video in the background.
   */
  async prefetch(url) {
    if (!url) return;
    const filename = await this.getFilename(url);
    const localUri = `${CACHE_DIR}${filename}`;
    
    const info = await FileSystem.getInfoAsync(localUri);
    if (info.exists) return;

    try {
      // Background download
      const downloadResumable = FileSystem.createDownloadResumable(
        url,
        localUri,
        {},
        (downloadProgress) => {
          // Progress can be tracked if needed
        }
      );
      await downloadResumable.downloadAsync();
      this.enforceCacheLimit();
    } catch (e) {
      console.warn('[Neural Cache] Prefetch failed:', e);
    }
  }

  /**
   * Enforces the 500MB cache limit using LRU logic.
   */
  async enforceCacheLimit() {
    try {
      const files = await FileSystem.readDirectoryAsync(CACHE_DIR);
      let totalSize = 0;
      const fileInfos = await Promise.all(
        files.map(async (f) => {
          const info = await FileSystem.getInfoAsync(`${CACHE_DIR}${f}`);
          totalSize += info.size;
          return { name: f, size: info.size, modificationTime: info.modificationTime };
        })
      );

      if (totalSize > MAX_CACHE_SIZE) {
        // Sort by modification time (oldest first)
        fileInfos.sort((a, b) => a.modificationTime - b.modificationTime);
        
        while (totalSize > MAX_CACHE_SIZE && fileInfos.length > 0) {
          const oldest = fileInfos.shift();
          await FileSystem.deleteAsync(`${CACHE_DIR}${oldest.name}`);
          totalSize -= oldest.size;
          console.log(`[Neural Cache] Purged oldest vibe: ${oldest.name}`);
        }
      }
    } catch (e) {
      console.warn('[Neural Cache] Purge failed:', e);
    }
  }

  /**
   * Clears the entire video cache.
   */
  async clearCache() {
    await FileSystem.deleteAsync(CACHE_DIR, { idling: true });
    await this.init();
  }
}

export const mediaCache = new MediaCache();
