import { create } from 'zustand';
import { supabase } from '../utils/supabase';

export const useWalletStore = create((set, get) => ({
  coins: 0,
  earnings: 0,
  loading: false,

  fetchWallet: async (userId) => {
    if (!userId) return;
    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('coins, earnings')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;
      set({ 
        coins: data.coins || 0, 
        earnings: data.earnings || 0,
        loading: false 
      });
    } catch (err) {
      console.error('Wallet Sync Error:', err.message);
      set({ loading: false });
    }
  },

  addCoins: async (userId, amount) => {
    const newTotal = get().coins + amount;
    set({ coins: newTotal });
    
    await supabase
      .from('profiles')
      .update({ coins: newTotal })
      .eq('id', userId);
  },

  sendGift: async (senderId, receiverId, giftValue) => {
    const currentCoins = get().coins;
    if (currentCoins < giftValue) {
      throw new Error('Insufficient Twin Coins');
    }

    const newSenderTotal = currentCoins - giftValue;
    set({ coins: newSenderTotal });

    // Update DB (Atomic-style simulation)
    try {
      // 1. Deduct from sender
      await supabase.from('profiles').update({ coins: newSenderTotal }).eq('id', senderId);
      
      // 2. Add to receiver's earnings
      const { data: receiverData } = await supabase.from('profiles').select('earnings').eq('id', receiverId).maybeSingle();
      const newEarnings = (receiverData?.earnings || 0) + (giftValue * 0.8); // 80% to creator
      await supabase.from('profiles').update({ earnings: newEarnings }).eq('id', receiverId);
      
      return true;
    } catch (err) {
      console.error('Gift Transaction Error:', err.message);
      return false;
    }
  },

  addEarnings: async (userId, amount) => {
    if (!userId || amount <= 0) return;
    
    try {
      const currentEarnings = get().earnings;
      const newTotal = currentEarnings + amount;
      
      // Optimistic Update
      set({ earnings: newTotal });
      
      // Persist to Registry
      const { error } = await supabase
        .from('profiles')
        .update({ earnings: newTotal })
        .eq('id', userId);

      if (error) throw error;
      console.log(`[Wallet] Revenue manifested: +$${amount.toFixed(4)} for node ${userId}`);
    } catch (err) {
      console.error('Revenue Manifestation Error:', err.message);
    }
  }
}));
