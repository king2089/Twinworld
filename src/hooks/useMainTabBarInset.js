import { useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMainTabBarScrollPadding } from '../constants/mainTabBar';

/** Bottom padding for scroll content on main-tab screens (clears floating dock). */
export function useMainTabBarInset(extra = 0) {
  const insets = useSafeAreaInsets();
  return useMemo(
    () => getMainTabBarScrollPadding(insets, extra),
    [insets.bottom, extra],
  );
}
