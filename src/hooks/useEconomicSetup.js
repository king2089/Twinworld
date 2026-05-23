import { useEffect } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { useWalletStore } from '../store/useWalletStore';
import { economicService } from '../services/economicService';

/** Sync Twin Wallet when the user session is active. */
export function useEconomicSetup() {
  const userId = useAuthStore((s) => s?.user?.id);
  const fetchWallet = useWalletStore((s) => s?.fetchWallet);

  useEffect(() => {
    if (!userId) return;
    economicService.setup(userId, fetchWallet).catch((e) => {
      console.warn('[Economic] setup:', e?.message);
    });
  }, [userId, fetchWallet]);
}
