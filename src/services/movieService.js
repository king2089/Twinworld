import { SYSTEM_SETTINGS } from '../config/systemSettings'; // Force Metro Cache Bust
import { supabase } from '../utils/supabase';

// The Movie Database (TMDB) integration engine
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

// High-fidelity fallback movies representing real data if credentials are not yet configured
const REAL_FALLBACK_MOVIES = [
  {
    id: 101,
    title: "ARCANE: SEASON 2",
    description: "Amidst the escalating conflict between the rich city of Piltover and the underground Zaun, two sisters fight on opposite sides of a war.",
    thumbnail_url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=600",
    media_url: "https://assets.mixkit.co/videos/preview/mixkit-futuristic-subway-station-with-neon-lights-42998-large.mp4",
    type: "show",
    rating: "9.6",
    release_date: "2024",
    duration: 45
  },
  {
    id: 102,
    title: "DUNE: PART TWO",
    description: "Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.",
    thumbnail_url: "https://images.unsplash.com/photo-1547483238-f400e65ccd56?q=80&w=600",
    media_url: "https://assets.mixkit.co/videos/preview/mixkit-flying-through-a-futuristic-digital-tunnel-42028-large.mp4",
    type: "movie",
    rating: "9.0",
    release_date: "2024",
    duration: 166
  },
  {
    id: 103,
    title: "CYBERPUNK: EDGERUNNERS",
    description: "A street kid trying to survive in a technology and body modification-obsessed city of the future becomes an edgerunner.",
    thumbnail_url: "https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=600",
    media_url: "https://assets.mixkit.co/videos/preview/mixkit-tunnel-of-neon-blue-lights-42172-large.mp4",
    type: "show",
    rating: "8.9",
    release_date: "2022",
    duration: 24
  },
  {
    id: 104,
    title: "SPIDER-MAN: BEYOND THE SPIDER-VERSE",
    description: "Miles Morales catapults across the Multiverse, where he encounters a team of Spider-People charged with protecting its very existence.",
    thumbnail_url: "https://images.unsplash.com/photo-1635805737707-575885ab0820?q=80&w=600",
    media_url: "https://assets.mixkit.co/videos/preview/mixkit-spinning-glowing-neon-rings-in-hud-interface-43003-large.mp4",
    type: "movie",
    rating: "9.3",
    release_date: "2025",
    duration: 140
  }
];

/**
 * Dynamically resolves the best authentication approach (v4 JWT Bearer vs v3 query param)
 * @param {string} endpoint - The target endpoint path
 */
const getTMDBRequest = (endpoint) => {
  const token = SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN;
  const apiKey = SYSTEM_SETTINGS.TMDB_API_KEY;

  if (token) {
    return {
      url: `${TMDB_BASE_URL}${endpoint}`,
      options: {
        method: 'GET',
        headers: {
          accept: 'application/json',
          Authorization: `Bearer ${token}`
        }
      }
    };
  }

  const connector = endpoint.includes('?') ? '&' : '?';
  return {
    url: `${TMDB_BASE_URL}${endpoint}${connector}api_key=${apiKey || ''}`,
    options: {
      method: 'GET',
      headers: {
        accept: 'application/json'
      }
    }
  };
};

export const movieService = {
  /**
   * Fetches real popular movies.
   */
  fetchPopularMovies: async () => {
    if (!SYSTEM_SETTINGS.TMDB_API_KEY && !SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN) {
      return REAL_FALLBACK_MOVIES.filter(m => m.type === 'movie');
    }

    try {
      const { url, options } = getTMDBRequest('/movie/popular?language=en-US&page=1');
      const response = await fetch(url, options);
      if (!response.ok) throw new Error('API fetch status error');
      const data = await response.json();

      return data.results.map(movie => ({
        id: movie.id,
        title: movie.title.toUpperCase(),
        description: movie.overview,
        thumbnail_url: movie.backdrop_path ? `${IMAGE_BASE_URL}${movie.backdrop_path}` : `${IMAGE_BASE_URL}${movie.poster_path}`,
        media_url: "https://assets.mixkit.co/videos/preview/mixkit-futuristic-subway-station-with-neon-lights-42998-large.mp4",
        type: "movie",
        rating: movie.vote_average ? movie.vote_average.toFixed(1) : "7.5",
        release_date: movie.release_date ? movie.release_date.split('-')[0] : "2024",
        duration: 120
      }));
    } catch (e) {
      console.error('[movieService] Error fetching movies:', e.message);
      return REAL_FALLBACK_MOVIES.filter(m => m.type === 'movie');
    }
  },

  /**
   * Fetches trending TV shows.
   */
  fetchTrendingShows: async () => {
    if (!SYSTEM_SETTINGS.TMDB_API_KEY && !SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN) {
      return REAL_FALLBACK_MOVIES.filter(m => m.type === 'show');
    }

    try {
      const { url, options } = getTMDBRequest('/tv/popular?language=en-US&page=1');
      const response = await fetch(url, options);
      if (!response.ok) throw new Error('API fetch status error');
      const data = await response.json();

      return data.results.map(show => ({
        id: show.id,
        title: show.name.toUpperCase(),
        description: show.overview,
        thumbnail_url: show.backdrop_path ? `${IMAGE_BASE_URL}${show.backdrop_path}` : `${IMAGE_BASE_URL}${show.poster_path}`,
        media_url: "https://assets.mixkit.co/videos/preview/mixkit-tunnel-of-neon-blue-lights-42172-large.mp4",
        type: "show",
        rating: show.vote_average ? show.vote_average.toFixed(1) : "8.0",
        release_date: show.first_air_date ? show.first_air_date.split('-')[0] : "2024",
        duration: 45
      }));
    } catch (e) {
      console.error('[movieService] Error fetching TV shows:', e.message);
      return REAL_FALLBACK_MOVIES.filter(m => m.type === 'show');
    }
  },

  /**
   * Fetches discover movies using the TMDB Discover API endpoint.
   */
  fetchDiscoverMovies: async () => {
    if (!SYSTEM_SETTINGS.TMDB_API_KEY && !SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN) {
      return REAL_FALLBACK_MOVIES.filter(m => m.type === 'movie');
    }

    try {
      const { url, options } = getTMDBRequest('/discover/movie?include_adult=false&include_video=false&language=en-US&page=1&sort_by=popularity.desc');
      const response = await fetch(url, options);
      if (!response.ok) throw new Error('API discover status error');
      const data = await response.json();

      return data.results.map(movie => ({
        id: movie.id,
        title: movie.title.toUpperCase(),
        description: movie.overview,
        thumbnail_url: movie.backdrop_path ? `${IMAGE_BASE_URL}${movie.backdrop_path}` : `${IMAGE_BASE_URL}${movie.poster_path}`,
        media_url: "https://assets.mixkit.co/videos/preview/mixkit-futuristic-subway-station-with-neon-lights-42998-large.mp4",
        type: "movie",
        rating: movie.vote_average ? movie.vote_average.toFixed(1) : "7.5",
        release_date: movie.release_date ? movie.release_date.split('-')[0] : "2024",
        duration: 120
      }));
    } catch (e) {
      console.error('[movieService] Error discovering movies:', e.message);
      return REAL_FALLBACK_MOVIES.filter(m => m.type === 'movie');
    }
  },

  /**
   * Fetches discover TV shows using the TMDB Discover TV API endpoint.
   */
  fetchDiscoverShows: async () => {
    if (!SYSTEM_SETTINGS.TMDB_API_KEY && !SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN) {
      return REAL_FALLBACK_MOVIES.filter(m => m.type === 'show');
    }

    try {
      const { url, options } = getTMDBRequest('/discover/tv?include_adult=false&include_null_first_air_dates=false&language=en-US&page=1&sort_by=popularity.desc');
      const response = await fetch(url, options);
      if (!response.ok) throw new Error('API discover TV status error');
      const data = await response.json();

      return data.results.map(show => ({
        id: show.id,
        title: show.name.toUpperCase(),
        description: show.overview,
        thumbnail_url: show.backdrop_path ? `${IMAGE_BASE_URL}${show.backdrop_path}` : `${IMAGE_BASE_URL}${show.poster_path}`,
        media_url: "https://assets.mixkit.co/videos/preview/mixkit-tunnel-of-neon-blue-lights-42172-large.mp4",
        type: "show",
        rating: show.vote_average ? show.vote_average.toFixed(1) : "8.0",
        release_date: show.first_air_date ? show.first_air_date.split('-')[0] : "2024",
        duration: 45
      }));
    } catch (e) {
      console.error('[movieService] Error discovering TV shows:', e.message);
      return REAL_FALLBACK_MOVIES.filter(m => m.type === 'show');
    }
  },

  /**
   * Fetches real video/trailer links from TMDB for a specific movie ID.
   */
  fetchMovieVideos: async (movieId) => {
    if (!SYSTEM_SETTINGS.TMDB_API_KEY && !SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN) {
      return [];
    }

    try {
      const { url, options } = getTMDBRequest(`/movie/${movieId}/videos`);
      const response = await fetch(url, options);
      if (!response.ok) throw new Error('API fetch movie videos status error');
      const data = await response.json();
      return data.results || [];
    } catch (e) {
      console.error(`[movieService] Error fetching movie videos for ${movieId}:`, e.message);
      return [];
    }
  },

  /**
   * Fetches real video/trailer links from TMDB for a specific TV show ID.
   */
  fetchShowVideos: async (showId) => {
    if (!SYSTEM_SETTINGS.TMDB_API_KEY && !SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN) {
      return [];
    }

    try {
      const { url, options } = getTMDBRequest(`/tv/${showId}/videos`);
      const response = await fetch(url, options);
      if (!response.ok) throw new Error('API fetch show videos status error');
      const data = await response.json();
      return data.results || [];
    } catch (e) {
      console.error(`[movieService] Error fetching show videos for ${showId}:`, e.message);
      return [];
    }
  },

  /**
   * Fetches detailed information for a movie including appended video streams and certifications.
   */
  fetchMovieDetails: async (movieId) => {
    if (!SYSTEM_SETTINGS.TMDB_API_KEY && !SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN) {
      return null;
    }

    try {
      const { url, options } = getTMDBRequest(`/movie/${movieId}?append_to_response=videos,images,release_dates`);
      const response = await fetch(url, options);
      if (!response.ok) throw new Error('API fetch movie details status error');
      return await response.json();
    } catch (e) {
      console.error(`[movieService] Error fetching movie details for ${movieId}:`, e.message);
      return null;
    }
  },

  /**
   * Fetches detailed information for a TV show including appended video streams and certifications.
   */
  fetchShowDetails: async (showId) => {
    if (!SYSTEM_SETTINGS.TMDB_API_KEY && !SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN) {
      return null;
    }

    try {
      const { url, options } = getTMDBRequest(`/tv/${showId}?append_to_response=videos,images,content_ratings`);
      const response = await fetch(url, options);
      if (!response.ok) throw new Error('API fetch show details status error');
      return await response.json();
    } catch (e) {
      console.error(`[movieService] Error fetching tv show details for ${showId}:`, e.message);
      return null;
    }
  },

  /**
   * Fetches detailed information for a TV show season, including all episode metadata.
   */
  fetchShowSeasonDetails: async (showId, seasonNumber = 1) => {
    if (!SYSTEM_SETTINGS.TMDB_API_KEY && !SYSTEM_SETTINGS.TMDB_ACCESS_TOKEN) {
      return null;
    }

    try {
      const { url, options } = getTMDBRequest(`/tv/${showId}/season/${seasonNumber}`);
      const response = await fetch(url, options);
      if (!response.ok) throw new Error(`API fetch tv show season ${seasonNumber} status error`);
      return await response.json();
    } catch (e) {
      console.error(`[movieService] Error fetching tv season details for ${showId} S${seasonNumber}:`, e.message);
      return null;
    }
  },

  /**
   * Fetches real streaming sources and deep links using the Watchmode API.
   * Resolves TMDB ID to Watchmode ID first.
   */
  fetchWatchmodeSources: async (tmdbId, type = 'movie') => {
    const apiKey = SYSTEM_SETTINGS.WATCHMODE_API_KEY;
    if (!apiKey || !tmdbId) return [];

    try {
      // 1. Resolve external TMDB ID to Watchmode ID
      const searchField = type === 'show' ? 'tmdb_tv_id' : 'tmdb_movie_id';
      const searchUrl = `https://api.watchmode.com/v1/search/?apiKey=${apiKey}&search_field=${searchField}&search_value=${tmdbId}`;
      const searchResponse = await fetch(searchUrl);
      if (!searchResponse.ok) throw new Error('Watchmode search lookup failed');
      const searchData = await searchResponse.json();

      if (!searchData.title_results || searchData.title_results.length === 0) {
        return [];
      }

      const watchmodeId = searchData.title_results[0].id;

      // 2. Fetch streaming sources for this Watchmode ID
      const sourcesUrl = `https://api.watchmode.com/v1/title/${watchmodeId}/sources/?apiKey=${apiKey}&regions=US`;
      const sourcesResponse = await fetch(sourcesUrl);
      if (!sourcesResponse.ok) throw new Error('Watchmode sources fetch failed');
      return await sourcesResponse.json();
    } catch (e) {
      console.error(`[movieService] Error fetching Watchmode sources for TMDB ${tmdbId}:`, e.message);
      return [];
    }
  },

  /**
   * Resolves direct HLS/MP4 streaming feed url from Supabase for a given TMDB ID.
   */
  fetchDirectMediaStream: async (tmdbId, type = 'movie') => {
    if (!tmdbId) return null;
    try {
      const { data, error } = await supabase
        .from('twin_tv_media_links')
        .select('stream_url')
        .eq('tmdb_id', parseInt(tmdbId))
        .eq('media_type', type)
        .maybeSingle();

      if (error) throw error;
      return data?.stream_url || null;
    } catch (e) {
      console.log('[movieService] Custom direct stream lookup returned null or not set:', e.message);
      return null;
    }
  }
};
