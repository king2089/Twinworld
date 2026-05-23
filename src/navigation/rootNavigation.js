import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

const READY_RETRY_MS = 100;
const READY_RETRY_MAX = 30;

export function navigateWhenReady(name, params, { retry = true } = {}) {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name, params);
    return true;
  }
  if (!retry) return false;

  let attempts = 0;
  const timer = setInterval(() => {
    attempts += 1;
    if (navigationRef.isReady()) {
      clearInterval(timer);
      navigationRef.navigate(name, params);
      return;
    }
    if (attempts >= READY_RETRY_MAX) {
      clearInterval(timer);
    }
  }, READY_RETRY_MS);
  return false;
}

export function navigateToWallet() {
  return navigateWhenReady('Wallet');
}
