import i18n from '../i18n';
import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  Image, 
  Animated,
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
  Alert
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../utils/supabase';
import * as Haptics from 'expo-haptics';

const GamerTournamentsScreen = ({ navigation }) => {
  const { vibe } = useTheme();
  const { profile } = useAuthStore();
  const { width } = useWindowDimensions();
  
  const [isJoined, setIsJoined] = useState(false);
  const [isWinner, setIsWinner] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Forge State
  const [newTTitle, setNewTTitle] = useState('');
  const [newTPrize, setNewTPrize] = useState('');
  const [newTEntry, setNewTEntry] = useState('');
  const [isForging, setIsForging] = useState(false);

  const [activeTournament, setActiveTournament] = useState(null);
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTournaments();
  }, []);

  const fetchTournaments = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('gamer_tournaments')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (data && data.length > 0) {
        const formatted = data.map(t => ({
          id: t.id,
          title: t.title,
          subtitle: t.entry_fee === 0 ? 'FREE ENTRY • ALL SKILLS' : `$${t.entry_fee} ENTRY • COMPETITIVE`,
          prizePool: t.prize_pool,
          entryFee: t.entry_fee === 0 ? 'FREE' : `$${t.entry_fee}`,
          participants: 0,
          maxParticipants: 100,
          startTime: new Date(t.start_time) > new Date() ? 'UPCOMING' : 'LIVE',
          image: t.title.includes('WARZONE') ? require('../assets/warzone.png') : 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&q=80&w=800',
          breakdown: [
            { rank: '1ST PLACE', amount: '70% POOL' },
            { rank: '2ND PLACE', amount: '20% POOL' },
            { rank: '3RD PLACE', amount: '10% POOL' }
          ]
        }));
        
        setTournaments(formatted);
        setActiveTournament(formatted[0]);
      }
    } catch (err) {
      console.error("Fetch tournaments failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#000', '#0a0a1a']} style={StyleSheet.absoluteFill} />
      
      {/* Dynamic Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{i18n.t('neural_tournaments')}</Text>
        <TouchableOpacity onPress={() => navigation.navigate('UpdateCommandCenter')}>
          <MaterialCommunityIcons name="update" size={24} color="#00CCFF" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {!activeTournament ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={vibe.primary} />
          </View>
        ) : (
          <>
            {/* Featured Tournament Card */}
            <View style={[styles.featuredCard, { width: width - 50 }]}>
              <Image 
                source={typeof activeTournament.image === 'number' ? activeTournament.image : { uri: activeTournament.image }} 
                style={styles.featuredImage} 
              />
              <LinearGradient 
                colors={['transparent', 'rgba(0,0,0,0.9)', '#000']} 
                style={styles.featuredGradient} 
              />
              <View style={styles.featuredContent}>
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>{i18n.t('live_streaming')}</Text>
                </View>
                <Text style={styles.featuredTitle}>{activeTournament.title}</Text>
                <Text style={styles.featuredSubtitle}>{activeTournament.subtitle}</Text>
                
                <View style={styles.prizeRow}>
                  <View>
                    <Text style={styles.prizeLabel}>{i18n.t('prize_pool')}</Text>
                    <Text style={styles.prizeValue}>{activeTournament.prizePool}</Text>
                  </View>
                  <TouchableOpacity 
                    style={[styles.joinBtn, { backgroundColor: isJoined ? '#00FF99' : vibe.primary }]}
                    onPress={async () => {
                      if (isJoined) return;
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      try {
                        const entryFee = parseFloat(activeTournament.entryFee.toString().replace(/[^0-9.]/g, '')) || 0;
                        const { data, error } = await supabase.rpc('join_gamer_tournament', {
                          p_user_id: profile.id,
                          p_tournament_id: activeTournament.id,
                          p_entry_fee: entryFee
                        });

                        if (error) throw error;

                        if (data) {
                          setIsJoined(true);
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        } else {
                          Alert.alert("REGISTRATION FAILED", "Insufficient balance to join tournament.");
                        }
                      } catch (err) {
                        console.error(err);
                        Alert.alert("REGISTRATION ERROR", err.message);
                      }
                    }}
                  >
                    <Text style={styles.joinBtnText}>{isJoined ? 'REGISTERED' : 'JOIN NOW'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
 
            {/* Payout Logic Test */}
            {isJoined && !isWinner && (
              <TouchableOpacity 
                style={styles.simulateWinBtn}
                onPress={async () => {
                  try {
                    const { data, error } = await supabase.rpc('payout_gamer_tournament', {
                      p_tournament_id: activeTournament.id,
                      p_winner_id: profile.id,
                      p_rank: 1,
                      p_amount: 5000.00
                    });

                    if (error) throw error;

                    if (data) {
                      setIsWinner(true);
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      Alert.alert("NEURAL PAYOUT", "Congratulations! $5,000.00 secure winner prize pool transferred.");
                    }
                  } catch (err) {
                    console.error(err);
                    Alert.alert("PAYOUT ERROR", err.message);
                  }
                }}
              >
                <LinearGradient colors={['#FFD700', '#FF3399']} style={styles.simulateWinGradient}>
                   <MaterialCommunityIcons name="trophy" size={20} color="#000" />
                   <Text style={styles.simulateWinText}>{i18n.t('simulate_su22_win')}</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}

            {isWinner && (
              <BlurView intensity={50} tint="dark" style={styles.winnerCard}>
                 <MaterialCommunityIcons name="star-face" size={50} color="#FFD700" />
                 <Text style={styles.winnerTitle}>{i18n.t('su22_champion')}</Text>
                 <Text style={styles.winnerAmount}>{i18n.t('5_000_00_transferred')}</Text>
              </BlurView>
            )}

            {/* Prize Pool Breakdown */}
            {activeTournament.breakdown && (
              <View style={styles.breakdownSection}>
                <Text style={styles.sectionTitle}>{i18n.t('pool_prize_allocation')}</Text>
                <View style={styles.breakdownGrid}>
                  {activeTournament.breakdown.map((item, idx) => (
                    <BlurView key={idx} intensity={10} tint="light" style={styles.breakdownItem}>
                      <Text style={styles.breakdownRank}>{item.rank}</Text>
                      <Text style={[styles.breakdownAmount, { color: idx === 0 ? '#FFD700' : (idx === 1 ? '#C0C0C0' : '#CD7F32') }]}>
                        {item.amount}
                      </Text>
                    </BlurView>
                  ))}
                </View>
              </View>
            )}


        {/* Stats Strip */}
        <View style={styles.statsStrip}>
           <View style={styles.statItem}>
             <Text style={styles.statVal}>{activeTournament.participants}/{activeTournament.maxParticipants}</Text>
             <Text style={styles.statLab}>{i18n.t('players')}</Text>
           </View>
           <View style={styles.divider} />
           <View style={styles.statItem}>
             <Text style={styles.statVal}>{activeTournament.entryFee}</Text>
             <Text style={styles.statLab}>{i18n.t('entry')}</Text>
           </View>
           <View style={styles.divider} />
           <View style={styles.statItem}>
             <Text style={[styles.statVal, { color: '#00FF99' }]}>{i18n.t('secure')}</Text>
             <Text style={styles.statLab}>{i18n.t('payout')}</Text>
           </View>
        </View>

        {/* Rules Section */}
        <Text style={styles.sectionTitle}>{i18n.t('neural_rules')}</Text>
        <BlurView intensity={20} tint="light" style={styles.rulesCard}>
           <View style={styles.ruleItem}>
             <MaterialCommunityIcons name="target" size={20} color={vibe.primary} />
             <Text style={styles.ruleText}>{i18n.t('last_team_standing_wins_the_full_5_000_n')}</Text>
           </View>
           <View style={styles.ruleItem}>
             <MaterialCommunityIcons name="security" size={20} color={vibe.primary} />
             <Text style={styles.ruleText}>{i18n.t('anti_cheat_synchronization_must_be_activ')}</Text>
           </View>
           <View style={styles.ruleItem}>
             <MaterialCommunityIcons name="broadcast" size={20} color={vibe.primary} />
             <Text style={styles.ruleText}>{i18n.t('winner_will_be_broadcasted_live_to_the_e')}</Text>
           </View>
        </BlurView>

        {/* Other Tournaments */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{i18n.t('upcoming_events')}</Text>
          <TouchableOpacity><Text style={styles.filterText}>{i18n.t('filter')}</Text></TouchableOpacity>
        </View>

        {tournaments.slice(1).map(t => (
          <TouchableOpacity key={t.id} style={styles.eventCard}>
            <BlurView intensity={15} tint="dark" style={styles.eventBlur}>
              <Image 
                source={typeof t.image === 'number' ? t.image : { uri: t.image }} 
                style={styles.eventThumb} 
              />
              <View style={styles.eventInfo}>
                <Text style={styles.eventTitle}>{t.title}</Text>
                <Text style={styles.eventSub}>{t.subtitle}</Text>
                <View style={styles.eventMeta}>
                   <Text style={styles.eventPrize}>{t.prizePool}</Text>
                   <Text style={styles.eventTime}>{t.startTime}</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.2)" />
            </BlurView>
          </TouchableOpacity>
        ))}
        </>
        )}

      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity 
        style={[styles.fab, { backgroundColor: vibe.primary }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          setShowCreateModal(true);
        }}
      >
         <MaterialCommunityIcons name="plus" size={32} color="#000" />
      </TouchableOpacity>

      {/* Forge Tournament Modal */}
      {showCreateModal && (
        <BlurView intensity={100} tint="dark" style={StyleSheet.absoluteFill}>
          <KeyboardAvoidingView 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
            style={styles.modalScroll}
          >
            <ScrollView contentContainerStyle={styles.modalContent}>
              <MaterialCommunityIcons name="molecule" size={64} color={vibe.primary} />
              <Text style={styles.modalTitle}>{i18n.t('forge_arena')}</Text>
              <Text style={styles.modalDesc}>{i18n.t('set_your_terms_define_the_stakes_and_bro')}</Text>
              
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('tournament_title')}</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="e.g. SU22 PRO LEAGUE" 
                  placeholderTextColor="rgba(255,255,255,0.2)"
                  value={newTTitle}
                  onChangeText={setNewTTitle}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('prize_pool_usd')}</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="e.g. 5000" 
                  keyboardType="numeric"
                  placeholderTextColor="rgba(255,255,255,0.2)"
                  value={newTPrize}
                  onChangeText={setNewTPrize}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{i18n.t('entry_fee_0_free')}</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="e.g. 10" 
                  keyboardType="numeric"
                  placeholderTextColor="rgba(255,255,255,0.2)"
                  value={newTEntry}
                  onChangeText={setNewTEntry}
                />
              </View>

              <TouchableOpacity 
                style={[styles.forgeBtn, { backgroundColor: vibe.primary }]}
                disabled={isForging}
                onPress={async () => {
                   if (!newTTitle || !newTPrize) return Alert.alert("ERROR", "Please define the arena terms.");
                   setIsForging(true);
                   Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                   
                   try {
                     await supabase.from('gamer_tournaments').insert({
                       title: newTTitle.toUpperCase(),
                       prize_pool: `$${newTPrize}`,
                       entry_fee: parseFloat(newTEntry || 0),
                       start_time: new Date(Date.now() + 3600000).toISOString()
                     });
                     
                     setShowCreateModal(false);
                     setNewTTitle('');
                     setNewTPrize('');
                     setNewTEntry('');
                     fetchTournaments(); // Refresh the list!
                   } catch (err) {
                     console.error("Forge failed:", err);
                   } finally {
                     setIsForging(false);
                   }
                }}
              >
                <Text style={styles.forgeBtnText}>{isForging ? 'FORGING...' : 'INITIALIZE ARENA'}</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Text style={styles.cancelText}>{i18n.t('abort_mission')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </BlurView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loadingContainer: { height: 400, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingBottom: 120 },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingTop: 60, 
    paddingHorizontal: 25, 
    marginBottom: 20 
  },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 2 },
  featuredCard: {
    height: 380,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#111',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  featuredImage: { ...StyleSheet.absoluteFillObject },
  featuredGradient: { ...StyleSheet.absoluteFillObject },
  featuredContent: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 30 },
  liveBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 51, 153, 0.2)', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, marginBottom: 15 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF3399', marginRight: 8 },
  liveText: { color: '#FF3399', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  featuredTitle: { color: '#fff', fontSize: 32, fontWeight: '900', letterSpacing: 2 },
  featuredSubtitle: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: '800', marginTop: 5, letterSpacing: 1 },
  prizeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 25 },
  prizeLabel: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 4 },
  prizeValue: { color: '#00FF99', fontSize: 28, fontWeight: '900' },
  joinBtn: { paddingHorizontal: 25, paddingVertical: 15, borderRadius: 18 },
  joinBtnText: { color: '#000', fontSize: 12, fontWeight: '900' },
  statsStrip: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 25, marginTop: 25, padding: 20, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  statItem: { alignItems: 'center', flex: 1 },
  statVal: { color: '#fff', fontSize: 14, fontWeight: '900' },
  statLab: { color: 'rgba(255,255,255,0.3)', fontSize: 8, fontWeight: '800', marginTop: 4 },
  divider: { width: 1, height: 20, backgroundColor: 'rgba(255,255,255,0.1)' },
  breakdownSection: { marginTop: 10 },
  breakdownGrid: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 25, gap: 10 },
  breakdownItem: { flex: 1, padding: 15, borderRadius: 20, overflow: 'hidden', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.03)' },
  breakdownRank: { color: 'rgba(255,255,255,0.3)', fontSize: 7, fontWeight: '900', letterSpacing: 1, marginBottom: 5 },
  breakdownAmount: { fontSize: 16, fontWeight: '900' },
  sectionTitle: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginLeft: 25, marginTop: 30, marginBottom: 15 },
  rulesCard: { marginHorizontal: 25, padding: 20, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  ruleItem: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 15 },
  ruleText: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600', flex: 1, lineHeight: 18 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 25 },
  filterText: { color: '#00CCFF', fontSize: 9, fontWeight: '900', marginTop: 15 },
  eventCard: { marginHorizontal: 25, marginBottom: 12 },
  eventBlur: { flexDirection: 'row', padding: 12, borderRadius: 24, overflow: 'hidden', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  eventThumb: { width: 64, height: 64, borderRadius: 16 },
  eventInfo: { flex: 1, marginLeft: 15 },
  eventTitle: { color: '#fff', fontSize: 14, fontWeight: '900' },
  eventSub: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '800', marginTop: 2 },
  eventMeta: { flexDirection: 'row', alignItems: 'center', gap: 15, marginTop: 6 },
  eventPrize: { color: '#00FF99', fontSize: 11, fontWeight: '900' },
  eventTime: { color: '#FF3399', fontSize: 9, fontWeight: '900' },
  simulateWinBtn: { marginHorizontal: 25, marginTop: 25, borderRadius: 18, overflow: 'hidden' },
  simulateWinGradient: { paddingVertical: 15, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
  simulateWinText: { color: '#000', fontSize: 12, fontWeight: '900' },
  winnerCard: { marginHorizontal: 25, marginTop: 25, padding: 30, borderRadius: 32, alignItems: 'center', borderWidth: 2, borderColor: '#FFD700' },
  winnerTitle: { color: '#fff', fontSize: 24, fontWeight: '900', marginTop: 15 },
  winnerAmount: { color: '#00FF99', fontSize: 14, fontWeight: '800', marginTop: 5 },
  fab: { 
    position: 'absolute', 
    bottom: 40, 
    right: 25, 
    width: 64, 
    height: 64, 
    borderRadius: 32, 
    justifyContent: 'center', 
    alignItems: 'center', 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 10 }, 
    shadowOpacity: 0.5, 
    shadowRadius: 15, 
    elevation: 10,
    zIndex: 1000
  },
  modalContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 40, paddingBottom: 100 },
  modalTitle: { color: '#fff', fontSize: 24, fontWeight: '900', marginTop: 20, letterSpacing: 3 },
  modalDesc: { color: 'rgba(255,255,255,0.4)', fontSize: 10, fontWeight: '800', textAlign: 'center', marginTop: 10, lineHeight: 18, marginBottom: 30 },
  inputContainer: { width: '100%', marginBottom: 20 },
  inputLabel: { color: 'rgba(255,255,255,0.3)', fontSize: 8, fontWeight: '900', letterSpacing: 2, marginBottom: 8 },
  input: { width: '100%', height: 56, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', color: '#fff', paddingHorizontal: 20, fontSize: 14, fontWeight: '800' },
  forgeBtn: { width: '100%', height: 60, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginTop: 20 },
  forgeBtnText: { color: '#000', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  cancelText: { color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '900', marginTop: 30, letterSpacing: 2 },
  modalScroll: { flex: 1 }
});

export default GamerTournamentsScreen;
