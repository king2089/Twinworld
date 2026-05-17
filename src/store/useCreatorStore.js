import { create } from 'zustand';
import { supabase } from '../utils/supabase';
import { useAuthStore } from './useAuthStore';

export const useCreatorStore = create((set, get) => ({
  eligibility: null,
  application: null,
  loading: false,
  rules: [],
  monetizationStats: null,
  payoutHistory: [],
  vibeRewardsSummary: null,
  vibeRewardTransactions: [],
  bankAccount: null,

  fetchCreatorData: async (userId) => {
    set({ loading: true });
    try {
      // 1. Fetch Eligibility
      const { data: eligibility } = await supabase
        .from('creator_program_eligibility')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      // 2. Fetch Application Status
      const { data: application } = await supabase
        .from('creator_program_applications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      // 3. Fetch Rules
      const { data: rules } = await supabase
        .from('creator_program_rules')
        .select('*')
        .order('id', { ascending: true });

      set({ 
        eligibility: eligibility || null, 
        application: application || null, 
        rules: rules || [],
        loading: false 
      });
    } catch (error) {
      console.error('Error fetching creator data:', error);
      set({ loading: false });
    }
  },

  applyToProgram: async (userId) => {
    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from('creator_program_applications')
        .insert([{ user_id: userId, status: 'pending' }])
        .select()
        .maybeSingle();

      if (error) throw error;
      set({ application: data, loading: false });
      return { success: true };
    } catch (error) {
      console.error('Error applying to creator program:', error);
      set({ loading: false });
      return { success: false, error: error.message };
    }
  },
  
  reviewApplication: async (applicationId, decision, notes = '') => {
    set({ loading: true });
    try {
      const { data, error } = await supabase.rpc('review_creator_program_application', {
        p_application_id: applicationId,
        p_decision: decision,
        p_notes: notes
      });

      if (error) throw error;
      
      const currentApp = get().application;
      if (currentApp && currentApp.id === applicationId) {
        set({ 
          application: { ...currentApp, status: decision, reviewed_at: new Date().toISOString() },
          loading: false 
        });
      } else {
        set({ loading: false });
      }
      
      return { success: true };
    } catch (error) {
      console.error('Error reviewing application:', error);
      set({ loading: false });
      return { success: false, error: error.message };
    }
  },

  analyticsRollup: [],
  analyticsSummary: null,
  deepAnalytics: {
    dailyDeep: [],
    globalReach: [],
    contentVelocity: [],
    communityHealth: [],
    dailyGrowth: [],
    liveFeed: [],
    topFans: [],
    spikeDetection: null,
    activeVideos: [],
    growthTrend: null
  },

  fetchDeepAnalytics: async (userId) => {
    set({ loading: true });
    try {
      const [dailyDeep, reach, velocity, health, growth, live, fans, spikes, active, trends] = await Promise.all([
        supabase.from('analytics_creator_daily_deep').select('*').eq('creator_id', userId).order('date', { ascending: true }).limit(30),
        supabase.from('analytics_global_reach_daily').select('*').eq('creator_id', userId).order('date', { ascending: true }).limit(30),
        supabase.from('analytics_content_velocity_daily').select('*').eq('creator_id', userId).order('date', { ascending: true }).limit(30),
        supabase.from('analytics_community_health_daily').select('*').eq('creator_id', userId).order('date', { ascending: true }).limit(30),
        supabase.from('daily_growth_rollup').select('*').eq('creator_id', userId).order('date', { ascending: true }).limit(30),
        supabase.from('analytics_live_feed_minute_rollup').select('*').eq('creator_id', userId).order('minute', { ascending: false }).limit(60),
        supabase.from('notifications').select('actor_id, actor:actor_id(username, avatar_url)').eq('user_id', userId).limit(100),
        supabase.from('analytics_live_feed_spike_detector').select('*').eq('creator_id', userId).maybeSingle(),
        supabase.from('feed_views')
          .select('video_id, videos:video_id(caption, thumbnail_url, like_count)')
          .eq('creator_id', userId)
          .gte('created_at', new Date(Date.now() - 15 * 60000).toISOString())
          .limit(100),
        supabase.from('analytics_follower_growth_trend').select('*').eq('creator_id', userId).order('date', { ascending: false }).limit(1).maybeSingle()
      ]);

      const fanCounts = {};
      const fanMetadata = {};
      (fans.data || []).forEach(f => {
        if (!f.actor_id) return;
        fanCounts[f.actor_id] = (fanCounts[f.actor_id] || 0) + 1;
        if (f.actor) fanMetadata[f.actor_id] = f.actor;
      });
      const topFans = Object.keys(fanCounts).map(id => ({ id, ...fanMetadata[id], interaction_count: fanCounts[id] })).sort((a, b) => b.interaction_count - a.interaction_count).slice(0, 5);

      const videoCounts = {};
      const videoMetadata = {};
      (active.data || []).forEach(v => {
        if (!v.video_id) return;
        videoCounts[v.video_id] = (videoCounts[v.video_id] || 0) + 1;
        if (v.videos) videoMetadata[v.video_id] = v.videos;
      });
      const activeVideos = Object.keys(videoCounts).map(id => ({ id, ...videoMetadata[id], recent_views: videoCounts[id] })).sort((a, b) => b.recent_views - a.recent_views).slice(0, 3);

      set({
        deepAnalytics: {
          dailyDeep: dailyDeep.data || [],
          globalReach: reach.data || [],
          contentVelocity: velocity.data || [],
          communityHealth: health.data || [],
          dailyGrowth: growth.data || [],
          liveFeed: (live.data || []).reverse(),
          topFans,
          spikeDetection: spikes.data || null,
          activeVideos,
          growthTrend: trends.data || null
        },
        loading: false
      });
    } catch (error) {
      console.error('Error fetching deep analytics:', error);
      set({ loading: false });
    }
  },

  refreshAnalyticsRollup: async () => {
    try {
      await Promise.all([
        supabase.rpc('refresh_daily_growth_rollup'),
        supabase.rpc('refresh_analytics_live_feed_minute_rollup')
      ]);
      return { success: true };
    } catch (error) {
      console.error('Error refreshing analytics rollups:', error);
      return { success: false, error: error.message };
    }
  },

  fetchRollupAnalytics: async (creatorId, fromDate, toDate, contentType = null) => {
    set({ loading: true });
    try {
      const [rollupRes, summaryRes] = await Promise.all([
        supabase.rpc('get_creator_rollup_analytics', {
          p_creator_id: creatorId,
          p_from: fromDate,
          p_to: toDate,
          p_content_type: contentType
        }),
        supabase.rpc('get_creator_rollup_summary', {
          p_creator_id: creatorId,
          p_from: fromDate,
          p_to: toDate,
          p_content_type: contentType
        })
      ]);

      if (rollupRes.error) throw rollupRes.error;
      if (summaryRes.error) throw summaryRes.error;

      set({ 
        analyticsRollup: rollupRes.data || [], 
        analyticsSummary: summaryRes.data?.[0] || null,
        loading: false 
      });
    } catch (error) {
      console.error('Error fetching analytics rollup:', error);
      set({ loading: false });
    }
  },

  tippingStats: { total: 0, growth: 0 },
  topSupporters: [],
  fetchTippingStats: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('wallet_transactions')
        .select('amount')
        .eq('user_id', userId)
        .eq('type', 'gift')
        .gt('amount', 0); // Only receive-side transactions

      if (error) throw error;
      
      const total = data.reduce((acc, curr) => acc + Number(curr.amount), 0);
      set({ tippingStats: { total, growth: 12 } }); // Growth hardcoded for now or calculated later
    } catch (error) {
      console.error('Error fetching tipping stats:', error);
    }
  },

  fetchTopSupporters: async (userId) => {
    try {
      // In a real app, this would be an RPC for performance, 
      // but we can aggregate here for now.
      const { data, error } = await supabase
        .from('wallet_transactions')
        .select(`
          amount,
          metadata
        `)
        .eq('user_id', userId)
        .eq('type', 'gift')
        .gt('amount', 0);

      if (error) throw error;

      const aggregated = {};
      data.forEach(tx => {
        const senderId = tx.metadata?.sender_id;
        if (!senderId) return;
        aggregated[senderId] = (aggregated[senderId] || 0) + Number(tx.amount);
      });

      // Fetch profiles for the top supporters
      const supporterIds = Object.keys(aggregated);
      if (supporterIds.length === 0) {
        set({ topSupporters: [] });
        return;
      }

      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', supporterIds);

      const topSupporters = (profiles || []).map(p => ({
        ...p,
        total_amount: aggregated[p.id]
      })).sort((a, b) => b.total_amount - a.total_amount);

      set({ topSupporters });
    } catch (error) {
      console.error('Error fetching top supporters:', error);
    }
  },

  sponsorshipOffers: [],
  sponsorshipApplications: [],
  fetchSponsorshipOffers: async () => {
    try {
      const { data, error } = await supabase
        .from('sponsorship_offers')
        .select('*')
        .eq('status', 'open')
        .order('created_at', { ascending: false });

      if (error) throw error;
      set({ sponsorshipOffers: data || [] });
    } catch (error) {
      console.error('Error fetching sponsorship offers:', error);
    }
  },

  fetchSponsorshipApplications: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('sponsorship_applications')
        .select(`
          *,
          offer:offer_id (*)
        `)
        .eq('creator_id', userId);

      if (error) throw error;
      set({ sponsorshipApplications: data || [] });
    } catch (error) {
      console.error('Error fetching sponsorship applications:', error);
    }
  },

  applyForSponsorship: async (offerId) => {
    set({ loading: true });
    try {
      const userId = useAuthStore.getState().user?.id;
      if (!userId) throw new Error('Unauthorized');

      const { data, error } = await supabase
        .from('sponsorship_applications')
        .insert([{ offer_id: offerId, creator_id: userId }])
        .select()
        .maybeSingle();

      if (error) throw error;
      
      // Refresh applications
      await get().fetchSponsorshipApplications(userId);
      set({ loading: false });
      return { success: true };
    } catch (error) {
      console.error('Error applying for sponsorship:', error);
      set({ loading: false });
      return { success: false, error: error.message };
    }
  },

  fetchMonetizationData: async (userId) => {
    set({ loading: true });
    try {
      const [stats, history, bank] = await Promise.all([
        supabase.from('creator_earnings_summary').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('creator_payouts').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
        supabase.from('creator_bank_accounts').select('*').eq('user_id', userId).maybeSingle()
      ]);
 
      set({
        monetizationStats: stats.data || null,
        payoutHistory: history.data || [],
        bankAccount: bank.data || null,
        loading: false
      });
    } catch (error) {
      console.error('Error fetching monetization data:', error);
      set({ loading: false });
    }
  },

  requestVibePayout: async (amount, methodId, isInstant = false) => {
    set({ loading: true });
    try {
      const { data, error } = await supabase.rpc('request_vibe_payout', {
        amount: amount,
        method_id: methodId,
        is_instant: isInstant
      });

      if (error) throw error;

      const userId = useAuthStore.getState().user?.id;
      if (userId) {
        await Promise.all([
          get().fetchVibeRewardsSummary(),
          get().fetchMonetizationData(userId)
        ]);
      }

      set({ loading: false });
      return { success: true, payoutId: data };
    } catch (error) {
      console.error('Error requesting vibe payout:', error);
      set({ loading: false });
      return { success: false, error: error.message };
    }
  },

  fetchVibeRewardTransactions: async () => {
    set({ loading: true });
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select(`
          id,
          message,
          created_at,
          metadata,
          video_id,
          videos:video_id (
            caption,
            thumbnail_url
          )
        `)
        .eq('type', 'reward')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      set({
        vibeRewardTransactions: data || [],
        loading: false
      });
    } catch (error) {
      console.error('Error fetching vibe reward transactions:', error);
      set({ loading: false });
    }
  },

  fetchVibeRewardsSummary: async () => {
    set({ loading: true });
    try {
      const { data, error } = await supabase.rpc('get_vibe_rewards_summary');

      if (error) throw error;

      set({
        vibeRewardsSummary: data || null,
        loading: false
      });
    } catch (error) {
      console.error('CRITICAL: Error fetching vibe rewards summary:', error);
      if (error.details) console.error('Details:', error.details);
      if (error.hint) console.error('Hint:', error.hint);
      set({ loading: false });
    }
  },

  saveBankAccount: async (userId, bankData) => {
    set({ loading: true });
    try {
      const last4 = bankData.account_number ? bankData.account_number.slice(-4) : null;
      
      const { data, error } = await supabase
        .from('creator_bank_accounts')
        .upsert([{ 
          user_id: userId, 
          ...bankData,
          last4: last4,
          updated_at: new Date() 
        }], { onConflict: 'user_id' })
        .select()
        .maybeSingle();

      if (error) throw error;

      set({ bankAccount: data, loading: false });
      return { success: true };
    } catch (error) {
      console.error('Error saving bank account:', error);
      set({ loading: false });
      return { success: false, error: error.message };
    }
  },

  getStripeOnboardingUrl: async () => {
    set({ loading: true });
    try {
      const user = useAuthStore.getState().user;
      if (!user) throw new Error('No authenticated user found');

      const { data, error } = await supabase.functions.invoke('stripe-get-connect-link', {
        method: 'POST',
        body: {
          refresh_url: 'https://twinmobile.tech/stripe/reauth',
          return_url: 'https://twinmobile.tech/stripe/return'
        }
      });

      if (error) {
        console.error('❌ Edge Function Error Details:', error);
        throw error;
      }
      set({ loading: false });
      return { success: true, url: data.url };
    } catch (error) {
      console.error('Error fetching Stripe onboarding URL:', error);
      if (error && error.context) {
        try {
          const text = await error.context.text();
          console.error('❌ Edge Function Response Body:', text);
        } catch (e) {
          console.error('Failed to parse error context text:', e);
        }
      }
      set({ loading: false });
      return { 
        success: false, 
        error: error.message || 'Unknown Handshake Error',
        details: error
      };
    }
  },

  // Academy & Achievements
  academyProgress: [],
  achievements: [],

  fetchAcademyProgress: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('user_academy_progress')
        .select('*')
        .eq('user_id', userId);
      if (error) throw error;
      set({ academyProgress: data });
    } catch (err) {
      console.error('Error fetching academy progress:', err);
    }
  },

  completeModule: async (userId, moduleId) => {
    try {
      const { error } = await supabase
        .from('user_academy_progress')
        .upsert({ 
          user_id: userId, 
          module_id: moduleId, 
          status: 'completed',
          completed_at: new Date().toISOString()
        });
      if (error) throw error;
      
      // Update local state
      const current = get().academyProgress;
      set({ academyProgress: [...current.filter(p => p.module_id !== moduleId), { module_id: moduleId, status: 'completed' }] });
      
      return { success: true };
    } catch (err) {
      console.error('Error completing module:', err);
      return { success: false, error: err.message };
    }
  },

  fetchAchievements: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('creator_achievements')
        .select('*')
        .eq('user_id', userId);
      if (error) throw error;
      set({ achievements: data });
    } catch (err) {
      console.error('Error fetching achievements:', err);
    }
  }
}));
