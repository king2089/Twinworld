import { create } from 'zustand';

/** Controls main tab dock visibility (hide while scrolling feeds). */
export const useTabBarStore = create((set) => ({
  hiddenByScroll: false,
  setHiddenByScroll: (hidden) => set({ hiddenByScroll: !!hidden }),
  resetTabBar: () => set({ hiddenByScroll: false }),
}));
