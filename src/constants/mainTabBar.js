/**
 * Main bottom tab dock (CustomTabBar in AppNavigator).
 * Use these helpers so scroll content clears the floating pill + center camera button.
 */

/** Pill height including icon + label row. */
export const MAIN_TAB_BAR_HEIGHT = 84;
/** Center camera button extends above the pill. */
export const MAIN_TAB_BAR_CAMERA_OVERFLOW = 14;
export const MAIN_TAB_BAR_CONTENT_GAP = 16;

export const MAIN_TAB_LABELS = {
  Home: 'HOME',
  Discover: 'EXPLORE',
  Inbox: 'INBOX',
  Profile: 'MINE',
  Camera: 'POST',
};

/** Distance from physical bottom edge to the bottom of the tab pill. */
export function getMainTabBarBottom(insets = { bottom: 0 }) {
  return Math.max(insets?.bottom ?? 0, 8);
}

/** ScrollView / FlashList paddingBottom so last rows sit above the dock. */
export function getMainTabBarScrollPadding(insets = { bottom: 0 }, extra = MAIN_TAB_BAR_CONTENT_GAP) {
  return (
    getMainTabBarBottom(insets) +
    MAIN_TAB_BAR_HEIGHT +
    MAIN_TAB_BAR_CAMERA_OVERFLOW +
    extra
  );
}
