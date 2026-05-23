import * as WebBrowser from 'expo-web-browser';
import { Alert, AppState } from 'react-native';
import { supabase } from '../utils/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import {
  stripeLog,
  stripeWarn,
  maskStripeId,
  parseStripeInvokeError,
} from '../utils/stripeLogger';
import { navigateToWallet as rootNavigateToWallet } from '../navigation/rootNavigation';
import { fetchStripeOnboardingUrl } from './stripeConnectApi';
import {
  getStripeConnectWebUrls,
  isStripeConnectCallbackUrl,
  STRIPE_WEB_BASE,
  STRIPE_RETURN_WEB,
  STRIPE_REAUTH_WEB,
  STRIPE_RETURN_APP,
} from './stripeConnectUrls';

export {
  STRIPE_WEB_BASE,
  STRIPE_RETURN_WEB,
  STRIPE_REAUTH_WEB,
  STRIPE_RETURN_APP,
  getStripeConnectWebUrls,
  isStripeConnectCallbackUrl,
};

WebBrowser.maybeCompleteAuthSession();

const RETURN_DEBOUNCE_MS = 4000;
let lastReturnHandledAt = 0;
let lastReturnKey = '';
let connectSessionOpen = false;
let foregroundWatch = null;

async function refreshRelatedWalletData(userId) {
  const tasks = [useWalletStore.getState().refreshWallet?.(userId)];
  try {
    const { useCreatorStore } = await import('../store/useCreatorStore');
    tasks.push(useCreatorStore.getState().fetchMonetizationData?.(userId));
  } catch (err) {
    stripeWarn('Creator monetization refresh skipped:', err?.message);
  }
  await Promise.all(tasks);
}

function mapStripeSyncPayload(data) {
  if (!data || data.error) return null;
  return {
    stripe_connect_id: data.stripe_connect_id ?? null,
    payouts_enabled: Boolean(data.payouts_enabled),
    stripe_details_submitted: Boolean(
      data.stripe_details_submitted ?? data.details_submitted
    ),
    details_submitted: Boolean(data.details_submitted ?? data.stripe_details_submitted),
    charges_enabled: Boolean(data.charges_enabled),
    currently_due: data.currently_due ?? [],
    pending_verification: data.pending_verification ?? [],
    linked: Boolean(data.linked ?? data.stripe_connect_id),
    transfers_status: data.transfers_status ?? null,
  };
}

async function invokeStripeLiveSync() {
  // Uses deployed stripe-get-connect-link (sync_only). Optional second endpoint if you deploy it later.
  const attempts = [
    { name: 'stripe-get-connect-link', body: { sync_only: true } },
    { name: 'stripe-sync-connect-status', body: {}, optional: true },
  ];

  let lastError = null;

  for (const { name, body, optional } of attempts) {
    try {
      const { data, error } = await supabase.functions.invoke(name, {
        method: 'POST',
        body,
      });
      if (error) {
        const message = await parseStripeInvokeError(error);
        lastError = message;
        const missing = /not found|404/i.test(message);
        if (optional && missing) {
          stripeLog(`${name} not deployed — skipped`);
          continue;
        }
        stripeWarn(`${name} failed:`, message);
        continue;
      }
      const mapped = mapStripeSyncPayload(data);
      if (mapped) return { mapped, via: name };
    } catch (err) {
      lastError = err?.message;
      if (!optional) stripeWarn(`${name} error:`, err?.message);
    }
  }

  if (lastError) stripeWarn('Stripe live sync unavailable:', lastError);
  return null;
}

export async function refreshStripeConnectStatus(userId) {
  if (!userId) return null;

  let synced = null;

  const live = await invokeStripeLiveSync();
  if (live?.mapped) {
    synced = live.mapped;
    useAuthStore.getState().syncProfileData?.({
      stripe_connect_id: synced.stripe_connect_id,
      payouts_enabled: synced.payouts_enabled,
      stripe_details_submitted: synced.stripe_details_submitted,
    });
    stripeLog(
      `Payout status synced (${live.via})`,
      maskStripeId(synced.stripe_connect_id),
      synced.payouts_enabled ? 'payouts on' : 'payouts off',
      synced.stripe_details_submitted ? 'details ok' : 'details pending'
    );
  }

  if (!synced) {
    const { data, error } = await supabase
      .from('profiles')
      .select('stripe_connect_id, payouts_enabled, stripe_details_submitted, full_name')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      stripeWarn('Profile sync failed:', error.message);
      return null;
    }

    if (data) {
      synced = data;
      useAuthStore.getState().syncProfileData?.(data);
      stripeLog(
        'Payout status synced (DB)',
        maskStripeId(data.stripe_connect_id),
        data.payouts_enabled ? 'enabled' : 'pending'
      );
    }
  }

  await refreshRelatedWalletData(userId);

  return synced;
}

export function getStripePayoutBlockReason(profile, syncResult) {
  if (!profile?.stripe_connect_id && !syncResult?.linked) {
    return 'not_linked';
  }
  const detailsOk =
    profile?.stripe_details_submitted ||
    syncResult?.stripe_details_submitted ||
    syncResult?.details_submitted;
  if (profile?.payouts_enabled || syncResult?.payouts_enabled || detailsOk) {
    return null;
  }
  const due = syncResult?.currently_due?.length ?? 0;
  const pending = syncResult?.pending_verification?.length ?? 0;
  if (pending > 0) return 'pending_verification';
  if (due > 0) return 'requirements_due';
  if (syncResult?.details_submitted) return 'stripe_review';
  return 'onboarding_incomplete';
}

function navigateToWalletScreen() {
  if (!rootNavigateToWallet()) {
    stripeWarn('Navigator not ready — wallet navigation skipped');
  }
}

export async function handleStripeConnectReturn(_nav, { isReauth = false, source = 'app' } = {}) {
  const returnKey = `${isReauth}:${source}`;
  const now = Date.now();
  if (now - lastReturnHandledAt < RETURN_DEBOUNCE_MS && lastReturnKey === returnKey) {
    stripeLog('Skipping duplicate return handler');
    return null;
  }
  lastReturnHandledAt = now;
  lastReturnKey = returnKey;

  stripeLog(isReauth ? 'Stripe reauth return' : 'Stripe onboarding return', `via ${source}`);

  const userId = useAuthStore.getState().user?.id;
  const data = await refreshStripeConnectStatus(userId);
  navigateToWalletScreen();

  const ready = Boolean(
    data?.payouts_enabled || data?.stripe_details_submitted || data?.details_submitted
  );
  const payoutsLive = Boolean(data?.payouts_enabled);
  Alert.alert(
    isReauth ? 'Continue Stripe setup' : ready ? 'Stripe ready' : 'Stripe linked',
    payoutsLive
      ? 'Your bank is connected. You can cash out from the wallet.'
      : ready
        ? 'Onboarding is complete. You can cash out now while Stripe finalizes payout activation.'
        : isReauth
          ? 'Complete any remaining Stripe steps, then tap Sync payout status on the wallet.'
          : 'Stripe saved your progress. Tap Sync payout status on the wallet if this stays pending.',
  );

  return data;
}

async function tryRecoverAfterDismiss(_nav, { showAlert = true } = {}) {
  const userId = useAuthStore.getState().user?.id;
  const data = await refreshStripeConnectStatus(userId);
  if (!data?.stripe_connect_id) return null;

  stripeLog('Recovered — Stripe Connect account on file');
  if (showAlert) {
    await handleStripeConnectReturn(null, { isReauth: false, source: 'dismiss_sync' });
  }
  return { success: true, via: 'dismiss_sync', data };
}

function stopForegroundWatch() {
  foregroundWatch?.remove?.();
  foregroundWatch = null;
}

function startForegroundWatch() {
  stopForegroundWatch();
  foregroundWatch = AppState.addEventListener('change', async (nextState) => {
    if (nextState !== 'active' || !connectSessionOpen) return;
    const recovered = await tryRecoverAfterDismiss(null, { showAlert: true });
    if (recovered) stopForegroundWatch();
  });
}

function promptSyncAfterCancel() {
  Alert.alert(
    'Stripe setup',
    'If you finished connecting your bank in Stripe, tap Sync to refresh your payout status.',
    [
      { text: 'Not now', style: 'cancel' },
      {
        text: 'Sync',
        onPress: async () => {
          const userId = useAuthStore.getState().user?.id;
          const data = await refreshStripeConnectStatus(userId);
          if (!data?.stripe_connect_id && !data?.linked) {
            Alert.alert(
              'Not linked yet',
              'No Stripe account found. Tap Connect Stripe and complete all steps in the form.'
            );
            return;
          }
          const latest = useAuthStore.getState().profile;
          if (latest?.payouts_enabled || data?.payouts_enabled) {
            Alert.alert('Payouts active', 'You can cash out from the wallet now.');
          } else if (latest?.stripe_details_submitted || data?.stripe_details_submitted) {
            Alert.alert('Ready to cash out', 'Onboarding is complete. Use Withdraw on the wallet.');
          } else {
            Alert.alert(
              'Still pending',
              'Stripe has your account but payouts are not enabled yet. Open Stripe to finish verification, then Sync again.'
            );
          }
        },
      },
    ]
  );
}

export async function openStripeConnectOnboarding(_nav) {
  if (connectSessionOpen) {
    stripeLog('Connect session already open — ignoring duplicate tap');
    return { success: false, cancelled: true };
  }

  connectSessionOpen = true;
  startForegroundWatch();

  try {
    const urls = getStripeConnectWebUrls();
    stripeLog('Opening Connect', urls.return_url);

    const result = await fetchStripeOnboardingUrl(urls);
    if (!result.success || !result.url) {
      return result;
    }

    try {
      const authResult = await WebBrowser.openAuthSessionAsync(
        result.url,
        urls.redirectUrl,
        { preferEphemeralSession: true }
      );
      stripeLog('Auth session finished:', authResult.type, authResult.url || '');

      if (authResult.type === 'success' && authResult.url) {
        stopForegroundWatch();
        await handleStripeConnectReturn(null, {
          isReauth: authResult.url.toLowerCase().includes('reauth'),
          source: 'auth_session',
        });
        return { success: true, via: 'auth_session' };
      }

      if (authResult.type === 'cancel' || authResult.type === 'dismiss') {
        const recovered = await tryRecoverAfterDismiss(null, { showAlert: false });
        if (recovered) {
          stopForegroundWatch();
          await handleStripeConnectReturn(null, { isReauth: false, source: 'cancel_sync' });
          return recovered;
        }
        promptSyncAfterCancel();
        return { success: false, cancelled: true };
      }
    } catch (err) {
      stripeWarn('Auth session failed:', err?.message);
    }

    return { success: false, cancelled: true, error: 'Could not open Stripe onboarding.' };
  } finally {
    connectSessionOpen = false;
    stopForegroundWatch();
  }
}
