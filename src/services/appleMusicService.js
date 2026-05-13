import { Platform } from 'react-native';
import { supabase } from '../utils/supabase';

/**
 * Twin World: Apple Music Neural Bridge
 * Manifesting high-fidelity musical frequencies from the Apple ecosystem.
 */

class AppleMusicService {
  constructor() {
    this.developerToken = null;
    this.userToken = null;
    this.storefront = 'us';
    this.isManifesting = false;
    this.lastManifestTime = 0;
    this.manifestToken(); // Auto-manifest on initialization
  }

  /**
   * --- Neural Manifestation: Fetching Dynamic Auth ---
   */
  async manifestToken(force = false) {
    // Neural Guard: Prevent concurrent manifestation
    if (this.isManifesting) return;
    const now = Date.now();
    if (!force && now - this.lastManifestTime < 10000) {
      console.warn('[Apple Music] manifestToken cooldown active. Skipping handshake.');
      return;
    }

    this.isManifesting = true;
    try {
      const { data, error } = await supabase.functions.invoke('apple-music-auth');
      if (error) throw error;
      if (data?.token) {
        this.developerToken = data.token;
        this.lastManifestTime = Date.now();
        console.log('[Apple Music] Neural Handshake: Token manifested.');
      }
    } catch (error) {
      console.error('[Apple Music] Manifestation Failed:', error.message);
    } finally {
      this.isManifesting = false;
    }
  }

  setDeveloperToken(token) {
    this.developerToken = token;
  }

  setUserToken(token) {
    this.userToken = token;
    console.log('[Apple Music] User Token synchronized.');
  }

  /**
   * --- Neural Discovery: Apple Music Catalog ---
   */

  async fetchWithRetry(url, options = {}, retries = 3) {
    if (!this.developerToken) {
      console.error('[Apple Music] Developer Token missing. Manifestation required.');
      return null;
    }

    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${this.developerToken}`,
      'Content-Type': 'application/json',
    };

    if (this.userToken) {
      headers['Music-User-Token'] = this.userToken;
    }

    try {
      const response = await fetch(url, { ...options, headers });
      
      if (response.status === 401) {
        console.warn('[Apple Music] Auth Expired. Re-calibrating...');
        await this.manifestToken(true); // Force bypass cooldown on 401
        if (retries > 0) return this.fetchWithRetry(url, options, retries - 1);
        return null;
      }

      if (!response.ok) {
        const errorData = await response.json();
        console.error(`[Apple Music] API Error [${response.status}]:`, errorData);
        throw new Error(errorData.message || 'Apple Music Transmission Error');
      }

      return await response.json();
    } catch (error) {
      if (retries > 0) return this.fetchWithRetry(url, options, retries - 1);
      throw error;
    }
  }

  async searchTracks(query, limit = 20) {
    try {
      const encodedQuery = encodeURIComponent(query);
      const url = `https://api.music.apple.com/v1/catalog/${this.storefront}/search?term=${encodedQuery}&types=songs&limit=${limit}`;
      const data = await this.fetchWithRetry(url);
      
      if (data?.results?.songs?.data) {
        return data.results.songs.data.map(song => this.normalizeTrack(song));
      }
      return [];
    } catch (error) {
      console.error('[Apple Music] Search Failed:', error);
      return [];
    }
  }

  async getTrendingTracks() {
    try {
      // Fetching "Top Charts" for the storefront
      const url = `https://api.music.apple.com/v1/catalog/${this.storefront}/charts?types=songs&limit=20`;
      const data = await this.fetchWithRetry(url);
      
      if (data?.results?.songs?.[0]?.data) {
        return data.results.songs[0].data.map(song => this.normalizeTrack(song));
      }
      
      // Fallback: Search for popular tracks if charts are unavailable
      console.warn('[Apple Music] Trending Charts unavailable. Manifesting search fallback...');
      return await this.searchTracks('Popular', 20);
    } catch (error) {
      console.error('[Apple Music] Trending Fetch Failed:', error);
      return [];
    }
  }

  async getNewReleases() {
    try {
      const url = `https://api.music.apple.com/v1/catalog/${this.storefront}/charts?types=songs&limit=20`;
      const data = await this.fetchWithRetry(url);
      if (data?.results?.songs?.[0]?.data) {
        return data.results.songs[0].data.map(song => this.normalizeTrack(song));
      }
      return [];
    } catch (error) {
      console.error('[Apple Music] New Releases Failed:', error);
      return [];
    }
  }

  async getGenreTracks(genreId) {
    try {
      const url = `https://api.music.apple.com/v1/catalog/${this.storefront}/charts?types=songs&limit=20&genre=${genreId}`;
      const data = await this.fetchWithRetry(url);
      if (data?.results?.songs?.[0]?.data) {
        return data.results.songs[0].data.map(song => this.normalizeTrack(song));
      }
      return [];
    } catch (error) {
      console.error(`[Apple Music] Genre [${genreId}] Fetch Failed:`, error);
      return [];
    }
  }

  async getArtistDetails(artistId) {
    try {
      const url = `https://api.music.apple.com/v1/catalog/${this.storefront}/artists/${artistId}?include=albums,songs`;
      const data = await this.fetchWithRetry(url);
      if (data?.data?.[0]) {
        return this.normalizeArtist(data.data[0]);
      }
      return null;
    } catch (error) {
      console.error(`[Apple Music] Artist [${artistId}] Details Failed:`, error);
      return null;
    }
  }

  async getArtistTopTracks(artistId) {
    try {
      const url = `https://api.music.apple.com/v1/catalog/${this.storefront}/artists/${artistId}/songs?limit=20`;
      const data = await this.fetchWithRetry(url);
      if (data?.data) {
        return data.data.map(song => this.normalizeTrack(song));
      }
      return [];
    } catch (error) {
      console.error(`[Apple Music] Artist [${artistId}] Top Tracks Failed:`, error);
      return [];
    }
  }

  async getArtistAlbums(artistId) {
    try {
      const url = `https://api.music.apple.com/v1/catalog/${this.storefront}/artists/${artistId}/albums?limit=20`;
      const data = await this.fetchWithRetry(url);
      if (data?.data) {
        return data.data.map(album => this.normalizeAlbum(album));
      }
      return [];
    } catch (error) {
      console.error(`[Apple Music] Artist [${artistId}] Albums Failed:`, error);
      return [];
    }
  }

  normalizeArtist(artist) {
    if (!artist?.id) return null;
    const { attributes } = artist;
    return {
      id: artist.id,
      name: attributes.name,
      genres: attributes.genreNames || [],
      images: attributes.artwork?.url 
        ? [{ url: attributes.artwork.url.replace('{w}', '1000').replace('{h}', '1000') }] 
        : [],
      followers: 0, // Apple Music doesn't expose public follower counts via this API
      source: 'apple-music'
    };
  }

  normalizeAlbum(album) {
    if (!album?.id) return null;
    const { attributes } = album;
    return {
      id: album.id,
      title: attributes.name,
      artist: attributes.artistName,
      cover: attributes.artwork?.url 
        ? attributes.artwork.url.replace('{w}', '500').replace('{h}', '500') 
        : 'https://via.placeholder.com/500',
      release_date: attributes.releaseDate,
      type: attributes.isSingle ? 'single' : 'album',
      source: 'apple-music'
    };
  }

  normalizeTrack(song) {
    if (!song?.id) return null;
    const { attributes } = song;
    
    // Apple Music artwork URL uses {w} and {h} placeholders
    const artworkUrl = attributes.artwork?.url
      ? attributes.artwork.url.replace('{w}', '500').replace('{h}', '500')
      : 'https://via.placeholder.com/500';

    return {
      id: song.id,
      title: attributes.name,
      artist: attributes.artistName,
      album: attributes.albumName,
      cover: artworkUrl,
      url: attributes.previews?.[0]?.url || null, // Preview URL for playback
      duration: attributes.durationInMillis || 0,
      uri: song.href,
      source: 'apple-music'
    };
  }

  /**
   * --- Native Handshake: MusicKit Authorization ---
   * Note: This usually requires a native module or expo-music-kit (legacy)
   * For now, we focus on the Catalog API using the Developer Token.
   */
  async getManifestStats(appleMusicId) {
    try {
      const { data, error } = await supabase
        .from('music_manifest')
        .select('manifest_count')
        .eq('apple_music_id', appleMusicId)
        .maybeSingle();
      
      if (error) throw error;
      return data?.manifest_count || 0;
    } catch (error) {
      console.error(`[Neural Sync] Failed to fetch manifest stats for ${appleMusicId}:`, error.message);
      return 0;
    }
  }
}

export const appleMusicService = new AppleMusicService();
