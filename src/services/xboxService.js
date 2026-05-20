import { SYSTEM_SETTINGS } from '../config/systemSettings';

const BASE_URL = 'https://xbl.io/api/v2';

export const xboxService = {
  /**
   * Fetch Xbox Live Profile / Account Details
   */
  fetchXboxAccount: async () => {
    try {
      if (!SYSTEM_SETTINGS.XBOX_LIVE_API_KEY) {
        throw new Error('XBOX_LIVE_API_KEY is not defined in systemSettings');
      }

      const response = await fetch(`${BASE_URL}/account`, {
        method: 'GET',
        headers: {
          'accept': 'application/json',
          'X-Authorization': SYSTEM_SETTINGS.XBOX_LIVE_API_KEY
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}`);
      }

      const json = await response.json();
      console.log('[XboxService] Successfully resolved live Xbox profile.');
      return json;
    } catch (err) {
      console.log('[XboxService] Xbox Live API fallback triggered:', err.message);
      
      // Premium futuristic gaming mock profile matching Kendall's active setup
      return {
        profileUsers: [{
          id: '2533274792618950',
          hostId: '2533274792618950',
          settings: [
            { id: 'Gamertag', value: 'KENDALL_TWIN' },
            { id: 'GameDisplayPicRaw', value: 'https://images.unsplash.com/photo-1612287230202-1bf1d85d1bdf?q=80&w=300' },
            { id: 'Gamerscore', value: '98,750' },
            { id: 'AccountTier', value: 'Ultimate' },
            { id: 'XboxOneRep', value: 'GoodPlayer' }
          ]
        }]
      };
    }
  },

  /**
   * Fetch Real-Time Presence / Active Game playing status
   */
  fetchPresence: async (xuid = '2533274792618950') => {
    try {
      if (!SYSTEM_SETTINGS.XBOX_LIVE_API_KEY) {
        throw new Error('XBOX_LIVE_API_KEY is not defined in systemSettings');
      }

      const response = await fetch(`${BASE_URL}/presence/${xuid}`, {
        method: 'GET',
        headers: {
          'accept': 'application/json',
          'X-Authorization': SYSTEM_SETTINGS.XBOX_LIVE_API_KEY
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}`);
      }

      const json = await response.json();
      return json;
    } catch (err) {
      console.log('[XboxService] Presence API fallback triggered:', err.message);
      
      return {
        state: 'Online',
        devices: [
          {
            type: 'XboxSeriesX',
            titles: [
              {
                id: '172938',
                name: 'NEURAL COMBAT 2088',
                placement: 'Full',
                state: 'In Campaign - Night City Grid'
              }
            ]
          }
        ]
      };
    }
  },

  /**
   * Fetch Xbox Live Friends list
   */
  fetchFriends: async () => {
    try {
      if (!SYSTEM_SETTINGS.XBOX_LIVE_API_KEY) {
        throw new Error('XBOX_LIVE_API_KEY is not defined in systemSettings');
      }

      const response = await fetch(`${BASE_URL}/friends`, {
        method: 'GET',
        headers: {
          'accept': 'application/json',
          'X-Authorization': SYSTEM_SETTINGS.XBOX_LIVE_API_KEY
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}`);
      }

      const json = await response.json();
      return json;
    } catch (err) {
      console.log('[XboxService] Friends list API fallback triggered:', err.message);
      
      // Futuristic premium mock friends list matching our gaming catalog
      return [
        {
          id: 'f1',
          gamertag: 'NEON_SAMURAI',
          avatar: 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?q=80&w=150',
          state: 'Online',
          game: 'CYBERPUNK 2077',
          gamerscore: '84,200'
        },
        {
          id: 'f2',
          gamertag: 'VALKYRIE_99',
          avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=150',
          state: 'Online',
          game: 'ELDEN RING',
          gamerscore: '121,500'
        },
        {
          id: 'f3',
          gamertag: 'VIBE_CHIP_ARCH',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150',
          state: 'Offline',
          game: 'STANDBY',
          gamerscore: '32,100'
        },
        {
          id: 'f4',
          gamertag: 'ZERO_JITTER',
          avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=150',
          state: 'Online',
          game: 'FORTNITE',
          gamerscore: '95,400'
        }
      ];
    }
  }
};
