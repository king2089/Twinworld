import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseAnonKey = 'sb_publishable_qLtcCujMfe9i-F7ZHSju6A_Q3hspZ6y';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: {
    headers: { 'x-my-custom-header': 'twin-world-neural-nexus' },
  },
  realtime: {
    params: {
      eventsPerSecond: 20,
    },
    heartbeatIntervalMs: 30000,
  },
});
