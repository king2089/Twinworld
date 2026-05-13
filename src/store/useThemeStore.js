import { create } from 'zustand';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../utils/supabase';

export const useThemeStore = create((set, get) => ({
  theme: 'dark', // 'light' | 'dark' | 'system'
  isDark: true,
  vibeColor: '#FF3399',
  navColor: '#00CCFF',

  initializeTheme: async (userId) => {
    const savedTheme = await AsyncStorage.getItem('twinworld_theme');
    const savedNavColor = await AsyncStorage.getItem('twinworld_nav_color');
    const systemTheme = Appearance.getColorScheme();
    
    // Default values
    let activeTheme = savedTheme || 'dark';
    let vibeColor = '#FF3399';
    let navColor = savedNavColor || '#00CCFF';

    // If user is logged in, fetch their cloud preference
    if (userId) {
      const { data } = await supabase
        .from('profiles')
        .select('theme_preference, vibe_color, navigation_color')
        .eq('id', userId)
        .maybeSingle();
      
      if (data) {
        if (data.theme_preference) activeTheme = data.theme_preference;
        if (data.vibe_color) vibeColor = data.vibe_color;
        if (data.navigation_color) navColor = data.navigation_color;
      }
    }
    
    const isDark = activeTheme === 'system' ? systemTheme === 'dark' : activeTheme === 'dark';
    set({ theme: activeTheme, isDark, vibeColor, navColor });
  },

  setTheme: async (newTheme) => {
    const systemTheme = Appearance.getColorScheme();
    const isDark = newTheme === 'system' ? systemTheme === 'dark' : newTheme === 'dark';
    
    await AsyncStorage.setItem('twinworld_theme', newTheme);
    set({ theme: newTheme, isDark });
    
    // Sync to Supabase in background
    const user = (await supabase.auth.getUser()).data.user;
    if (user) {
      await supabase.from('profiles').update({ theme_preference: newTheme }).eq('id', user.id);
    }
  },

  setVibeColor: async (color) => {
    set({ vibeColor: color });
    const user = (await supabase.auth.getUser()).data.user;
    if (user) {
      await supabase.from('profiles').update({ vibe_color: color }).eq('id', user.id);
    }
  },

  setNavColor: async (color) => {
    set({ navColor: color });
    await AsyncStorage.setItem('twinworld_nav_color', color);
    const user = (await supabase.auth.getUser()).data.user;
    if (user) {
      await supabase.from('profiles').update({ navigation_color: color }).eq('id', user.id);
    }
  },

  toggleTheme: () => {
    const currentTheme = get().theme;
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    get().setTheme(nextTheme);
  }
}));
