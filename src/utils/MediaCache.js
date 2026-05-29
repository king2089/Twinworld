import { Directory, File } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import { cacheDirectory } from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';

const CACHE_DIR_PATH = `${cacheDirectory}video_manifests/`;
const MAX_CACHE_SIZE = 500 * 1024 * 1024; // 500MB

/**
 * MediaCache Utility
 * Implements persistent video caching with LRU purging logic for the v2.9.4 Neural Overhaul.
 */
class MediaCache {
  constructor() {
    this.cacheDir = new Directory(CACHE_DIR_PATH);
    this.init();
  }

  async init() {
    if (!this.cacheDir.exists) {
      await this.cacheDir.create();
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
    const localUri = `${CACHE_DIR_PATH}${filename}`;
    const file = new File(localUri);
    
    if (file.exists) {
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
    const localUri = `${CACHE_DIR_PATH}${filename}`;
    const file = new File(localUri);
    
    if (file.exists) return;

    try {
      // Legacy File download API
      await FileSystem.downloadAsync(url, localUri);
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
      const files = await this.cacheDir.list();
      let totalSize = 0;
      
      const fileInfos = (await Promise.all(
        files.map(async (fileName) => {
          try {
            const file = new File(`${CACHE_DIR_PATH}${fileName}`);
            const info = await file.info();
            const size = Number(info?.size || 0);
            totalSize += size;
            return {
              name: fileName,
              size,
              modificationTime: info?.modificationTime || 0,
              file,
            };
          } catch (_) {
            // File may have been deleted/moved or the platform may reject info() calls.
            // Skip this entry so cache purging can continue without noise.
            return null;
          }
        }),
      )).filter(Boolean);

      if (totalSize > MAX_CACHE_SIZE) {
        // Sort by modification time (oldest first)
        fileInfos.sort((a, b) => a.modificationTime - b.modificationTime);
        
        while (totalSize > MAX_CACHE_SIZE && fileInfos.length > 0) {
          const oldest = fileInfos.shift();
          await oldest.file.delete();
          totalSize -= oldest.size;
          console.log(`[Neural Cache] Purged oldest vibe: ${oldest.name}`);
        }
      }
    } catch (e) {
      console.warn('[Neural Cache] Purge failed:', e);
    }
  }

  /**
   * Returns cache footprint stats for the settings UI.
   */
  async getCacheSizeInfo() {
    try {
      if (!this.cacheDir.exists) return { totalSize: 0, maxSize: MAX_CACHE_SIZE };
      const files = await this.cacheDir.list();
      let totalSize = 0;
      
      await Promise.all(
        files.map(async (fileName) => {
          try {
            const file = new File(`${CACHE_DIR_PATH}${fileName}`);
            const info = await file.info();
            totalSize += info.size;
          } catch (e) {}
        })
      );

      return { totalSize, maxSize: MAX_CACHE_SIZE };
    } catch (e) {
      console.warn('[Neural Cache] getCacheSizeInfo failed:', e);
      return { totalSize: 0, maxSize: MAX_CACHE_SIZE };
    }
  }

  /**
   * Clears the entire video cache.
   */
  async clearCache() {
    if (this.cacheDir.exists) {
      await this.cacheDir.delete();
    }
    await this.init();
  }
}

export const mediaCache = new MediaCache();
