import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Share,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../store/useAuthStore';
import { mapCrewService, uploadCrewLogo } from '../services/mapCrewService';
import { twinMapService } from '../services/twinMapService';
import CrewLogo from '../components/CrewLogo';
import TerritoryColorPicker from '../components/TerritoryColorPicker';
import { territoryColorForProfile } from '../utils/territoryColor';
import { TWIN_MAP_TERRITORY_MODES } from '../config/twinMapConfig';
import {
  canParticipateArtistMap,
  canParticipateCreatorMap,
} from '../utils/twinMapAccess';

const ACCENT = '#FFD700';
const CREATOR_COLOR = '#FF3399';
const ARTIST_COLOR = '#FF5F1F';

function modeLabel(mode) {
  return mode === TWIN_MAP_TERRITORY_MODES.CREATOR ? 'CREATORS' : 'ARTISTS';
}

function modeAccent(mode) {
  return mode === TWIN_MAP_TERRITORY_MODES.CREATOR ? CREATOR_COLOR : ARTIST_COLOR;
}

const TwinMapCrewsScreen = ({ navigation }) => {
  const user = useAuthStore((s) => s?.user);
  const profile = useAuthStore((s) => s?.profile);
  const updateProfile = useAuthStore((s) => s?.updateProfile);
  const canCreator = useMemo(() => canParticipateCreatorMap(profile), [profile]);
  const canArtist = useMemo(() => canParticipateArtistMap(profile), [profile]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [memberships, setMemberships] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [members, setMembers] = useState([]);
  const [crewBlocks, setCrewBlocks] = useState([]);

  const [createName, setCreateName] = useState('');
  const [createTag, setCreateTag] = useState('');
  const [createMode, setCreateMode] = useState(
    canCreator ? TWIN_MAP_TERRITORY_MODES.CREATOR : TWIN_MAP_TERRITORY_MODES.ARTIST,
  );
  const [joinCode, setJoinCode] = useState('');
  const [createLogoUri, setCreateLogoUri] = useState(null);
  const [createCrewColor, setCreateCrewColor] = useState(null);
  const [territoryColor, setTerritoryColor] = useState(() => territoryColorForProfile(profile, user?.id));

  const activeMembership = useMemo(() => {
    const row = memberships.find((m) => m.crew?.is_active);
    return row ?? null;
  }, [memberships]);

  const myCrew = activeMembership?.crew ?? null;
  const isLeader = activeMembership?.role === 'leader';

  const load = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [mine, crews] = await Promise.all([
        mapCrewService.fetchMyMemberships(user.id),
        mapCrewService.fetchActiveCrews(),
      ]);
      setMemberships(mine);
      setLeaderboard(crews);

      const crewId = mine.find((m) => m.crew?.is_active)?.crew?.id;
      if (crewId) {
        const [m, b] = await Promise.all([
          mapCrewService.fetchCrewMembers(crewId),
          mapCrewService.fetchCrewBlocks(crewId),
        ]);
        setMembers(m);
        setCrewBlocks(b);
      } else {
        setMembers([]);
        setCrewBlocks([]);
      }
    } catch (e) {
      Alert.alert(
        'Map Crews',
        e.message || 'Failed to load crews. Run migration 20260524000001_map_crews.sql.',
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setTerritoryColor(territoryColorForProfile(profile, user?.id));
  }, [profile?.map_territory_color, profile?.id, user?.id]);

  const handleTerritoryColor = async (hex) => {
    setTerritoryColor(hex);
    setBusy(true);
    try {
      const saved = await twinMapService.setTerritoryColor(hex);
      setTerritoryColor(saved);
      await updateProfile?.({ map_territory_color: saved });
      Haptics.selectionAsync();
    } catch (e) {
      Alert.alert('Color update failed', e.message);
      setTerritoryColor(territoryColorForProfile(profile, user?.id));
    } finally {
      setBusy(false);
    }
  };

  const handleCrewColor = async (hex) => {
    if (!isLeader || !myCrew?.id) return;
    setBusy(true);
    try {
      const saved = await mapCrewService.updateCrewColor(myCrew.id, hex);
      await load();
      Haptics.selectionAsync();
      return saved;
    } catch (e) {
      Alert.alert('Crew color failed', e.message);
    } finally {
      setBusy(false);
    }
  };

  const pickCrewLogo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Photos', 'Allow photo access to set a crew logo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) {
      Haptics.selectionAsync();
      setCreateLogoUri(result.assets[0].uri);
    }
  };

  const pickLeaderLogoUpdate = async () => {
    if (!isLeader || !myCrew?.id) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled) return;
    setBusy(true);
    try {
      const url = await uploadCrewLogo(user.id, result.assets[0].uri);
      await mapCrewService.updateCrewLogo(myCrew.id, url);
      await load();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert('Logo update failed', e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async () => {
    const name = createName.trim();
    if (name.length < 2) {
      Alert.alert('Crew name', 'Use at least 2 characters.');
      return;
    }
    if (createMode === TWIN_MAP_TERRITORY_MODES.CREATOR && !canCreator) {
      Alert.alert('Creator mode required', 'Enable Creator mode in Command Center first.');
      return;
    }
    if (createMode === TWIN_MAP_TERRITORY_MODES.ARTIST && !canArtist) {
      Alert.alert('Artist mode required', 'Enable Artist mode in Command Center first.');
      return;
    }
    setBusy(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      let logoUrl = null;
      if (createLogoUri && user?.id) {
        logoUrl = await uploadCrewLogo(user.id, createLogoUri);
      }
      await mapCrewService.createCrew(
        name,
        createMode,
        createTag.trim() || null,
        createCrewColor || territoryColor,
        logoUrl,
      );
      setCreateName('');
      setCreateTag('');
      setCreateLogoUri(null);
      setCreateCrewColor(null);
      await load();
      Alert.alert('Crew chartered', 'Share your invite code so members can join.');
    } catch (e) {
      Alert.alert('Could not create crew', e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    const code = joinCode.trim();
    if (code.length < 4) {
      Alert.alert('Invite code', 'Enter the 6-character crew code.');
      return;
    }
    setBusy(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await mapCrewService.joinCrew(code);
      setJoinCode('');
      await load();
      Alert.alert('Welcome aboard', 'You joined the crew. Link your claimed blocks from the map.');
    } catch (e) {
      Alert.alert('Could not join', e.message);
    } finally {
      setBusy(false);
    }
  };

  const shareInvite = async () => {
    if (!myCrew?.invite_code) return;
    try {
      await Share.share({
        message: `Join my Twin Map crew "${myCrew.name}" — code: ${myCrew.invite_code}`,
      });
    } catch (_) { /* cancelled */ }
  };

  const confirmLeave = () => {
    Alert.alert(
      isLeader && members.length > 1 ? 'Transfer required' : 'Leave crew',
      isLeader && members.length > 1
        ? 'Dissolve the crew or ask a member to lead before you leave.'
        : 'Leave this crew? Your linked blocks will unlink.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await mapCrewService.leaveCrew();
              await load();
            } catch (e) {
              Alert.alert('Error', e.message);
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const confirmDissolve = () => {
    Alert.alert(
      'Dissolve crew',
      'This removes all members and unlinks crew blocks. Cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Dissolve',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await mapCrewService.dissolveCrew();
              await load();
            } catch (e) {
              Alert.alert('Error', e.message);
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const openMap = () => {
    navigation.navigate('TwinMap', {
      initialLayer:
        myCrew?.territory_mode === TWIN_MAP_TERRITORY_MODES.ARTIST
          ? 'artists_territory'
          : 'creators_territory',
    });
  };

  if (!canCreator && !canArtist) {
    return (
      <View style={styles.lockedRoot}>
        <StatusBar style="light" />
        <SafeAreaView style={styles.lockedSafe}>
          <MaterialCommunityIcons name="account-group" size={48} color={ACCENT} />
          <Text style={styles.lockedTitle}>MAP CREWS</Text>
          <Text style={styles.lockedBody}>
            Activate Creator or Artist mode in Command Center to charter or join a territory crew.
          </Text>
          <TouchableOpacity style={styles.lockedBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.lockedBtnText}>BACK</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LinearGradient colors={['#0a0612', '#1a1208', '#0a0612']} style={StyleSheet.absoluteFill} />

      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <BlurView intensity={30} tint="dark" style={styles.backBlur}>
              <Ionicons name="chevron-back" size={22} color="#fff" />
            </BlurView>
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.title}>MAP CREWS</Text>
            <Text style={styles.subtitle}>TEAM BLOCKS · REVENUE SPLITS · CREW WARS</Text>
          </View>
          <TouchableOpacity style={styles.mapBtn} onPress={openMap}>
            <MaterialCommunityIcons name="map-marker-radius" size={22} color="#00FF99" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {loading ? (
            <ActivityIndicator color={ACCENT} style={{ marginTop: 40 }} />
          ) : myCrew ? (
            <>
              <Text style={styles.sectionTitle}>YOUR TERRITORY COLOR</Text>
              <BlurView intensity={25} tint="dark" style={styles.formCard}>
                <TerritoryColorPicker
                  value={territoryColor}
                  onSelect={handleTerritoryColor}
                  accent="#00FF99"
                />
              </BlurView>

              <BlurView intensity={40} tint="dark" style={styles.crewCard}>
                <View style={styles.crewCardHeader}>
                  <CrewLogo
                    logoUrl={myCrew.logo_url}
                    fallbackColor={myCrew.crew_color || ACCENT}
                    size={52}
                    onPress={isLeader ? pickLeaderLogoUpdate : undefined}
                    showEditHint={isLeader}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.crewName}>{myCrew.name}</Text>
                    {myCrew.tag ? <Text style={styles.crewTag}>#{myCrew.tag}</Text> : null}
                    <Text style={[styles.crewMode, { color: modeAccent(myCrew.territory_mode) }]}>
                      {modeLabel(myCrew.territory_mode)} TERRITORY
                    </Text>
                  </View>
                  <View style={styles.heatBox}>
                    <Text style={styles.heatVal}>{Number(myCrew.heat_score || 0).toFixed(0)}</Text>
                    <Text style={styles.heatLbl}>HEAT</Text>
                  </View>
                </View>

                <Text style={styles.splitNote}>{myCrew.revenue_split_note}</Text>

                {isLeader && (
                  <TerritoryColorPicker
                    value={myCrew.crew_color || ACCENT}
                    onSelect={handleCrewColor}
                    accent={ACCENT}
                    label="CREW COLOR"
                  />
                )}

                <View style={styles.inviteRow}>
                  <Text style={styles.inviteCode}>{myCrew.invite_code}</Text>
                  <TouchableOpacity style={styles.inviteAction} onPress={shareInvite}>
                    <Ionicons name="share-outline" size={20} color={ACCENT} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.inviteHint}>
                  {isLeader ? 'Leader — share code to recruit (max ' : 'Members — '}
                  {members.length}/{myCrew.max_members}
                  {isLeader ? ')' : ''}
                </Text>
              </BlurView>

              <Text style={styles.sectionTitle}>SQUAD ({members.length})</Text>
              {members.map((m) => (
                <View key={m.id} style={styles.memberRow}>
                  <MaterialCommunityIcons
                    name={m.role === 'leader' ? 'crown' : 'account'}
                    size={18}
                    color={m.role === 'leader' ? ACCENT : 'rgba(255,255,255,0.5)'}
                  />
                  <Text style={styles.memberName}>@{m.profile?.username || 'member'}</Text>
                  {m.user_id === user?.id ? (
                    <Text style={styles.youBadge}>YOU</Text>
                  ) : null}
                </View>
              ))}

              <Text style={styles.sectionTitle}>LINKED BLOCKS ({crewBlocks.length})</Text>
              {crewBlocks.length === 0 ? (
                <Text style={styles.hint}>
                  Claim a block on Twin Map, open it, and link it to your crew from the territory sheet.
                </Text>
              ) : (
                crewBlocks.map((b) => (
                  <View key={b.id} style={styles.blockRow}>
                    <View style={[styles.blockDot, { backgroundColor: b.claim_color || ACCENT }]} />
                    <Text style={styles.blockText}>
                      {b.region?.name} · {b.block_key} · @{b.owner?.username}
                    </Text>
                  </View>
                ))
              )}

              <TouchableOpacity style={styles.primaryBtn} onPress={openMap}>
                <LinearGradient colors={['#00FF99', '#00CCFF']} style={styles.primaryGradient}>
                  <MaterialCommunityIcons name="map" size={20} color="#0a0612" />
                  <Text style={styles.primaryText}>OPEN TWIN MAP</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity style={styles.secondaryBtn} onPress={confirmLeave} disabled={busy}>
                <Text style={styles.secondaryText}>LEAVE CREW</Text>
              </TouchableOpacity>
              {isLeader && (
                <TouchableOpacity style={styles.dangerBtn} onPress={confirmDissolve} disabled={busy}>
                  <Text style={styles.dangerText}>DISSOLVE CREW</Text>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <>
              <Text style={styles.sectionTitle}>YOUR TERRITORY COLOR</Text>
              <BlurView intensity={25} tint="dark" style={styles.formCard}>
                <TerritoryColorPicker
                  value={territoryColor}
                  onSelect={handleTerritoryColor}
                  accent="#00FF99"
                />
                <Text style={styles.colorHint}>Applies to all blocks you claim on Twin Map.</Text>
              </BlurView>

              <Text style={styles.sectionTitle}>CHARTER A CREW</Text>
              <BlurView intensity={25} tint="dark" style={styles.formCard}>
                <TouchableOpacity style={styles.logoPickRow} onPress={pickCrewLogo} activeOpacity={0.85}>
                  <CrewLogo
                    logoUrl={createLogoUri}
                    fallbackColor={ACCENT}
                    size={64}
                    showEditHint
                  />
                  <View style={styles.logoPickText}>
                    <Text style={styles.logoPickTitle}>CREW LOGO</Text>
                    <Text style={styles.logoPickHint}>Tap to add squad emblem (optional)</Text>
                  </View>
                </TouchableOpacity>
                <TextInput
                  style={styles.input}
                  placeholder="Crew name"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  value={createName}
                  onChangeText={setCreateName}
                  maxLength={32}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Tag (optional)"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  value={createTag}
                  onChangeText={setCreateTag}
                  maxLength={6}
                  autoCapitalize="characters"
                />
                <View style={styles.modeRow}>
                  {canCreator && (
                    <TouchableOpacity
                      style={[
                        styles.modePill,
                        createMode === TWIN_MAP_TERRITORY_MODES.CREATOR && {
                          backgroundColor: CREATOR_COLOR,
                        },
                      ]}
                      onPress={() => setCreateMode(TWIN_MAP_TERRITORY_MODES.CREATOR)}
                    >
                      <Text style={styles.modePillText}>CREATORS</Text>
                    </TouchableOpacity>
                  )}
                  {canArtist && (
                    <TouchableOpacity
                      style={[
                        styles.modePill,
                        createMode === TWIN_MAP_TERRITORY_MODES.ARTIST && {
                          backgroundColor: ARTIST_COLOR,
                        },
                      ]}
                      onPress={() => setCreateMode(TWIN_MAP_TERRITORY_MODES.ARTIST)}
                    >
                      <Text style={styles.modePillText}>ARTISTS</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <TerritoryColorPicker
                  value={createCrewColor || territoryColor}
                  onSelect={setCreateCrewColor}
                  accent={modeAccent(createMode)}
                />
                <TouchableOpacity style={styles.goldBtn} onPress={handleCreate} disabled={busy}>
                  {busy ? (
                    <ActivityIndicator color="#0a0612" />
                  ) : (
                    <Text style={styles.goldBtnText}>CHARTER CREW</Text>
                  )}
                </TouchableOpacity>
              </BlurView>

              <Text style={styles.sectionTitle}>JOIN WITH CODE</Text>
              <BlurView intensity={25} tint="dark" style={styles.formCard}>
                <TextInput
                  style={styles.input}
                  placeholder="6-character invite"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  value={joinCode}
                  onChangeText={(t) => setJoinCode(t.toUpperCase())}
                  maxLength={6}
                  autoCapitalize="characters"
                />
                <TouchableOpacity style={styles.goldBtn} onPress={handleJoin} disabled={busy}>
                  {busy ? (
                    <ActivityIndicator color="#0a0612" />
                  ) : (
                    <Text style={styles.goldBtnText}>JOIN CREW</Text>
                  )}
                </TouchableOpacity>
              </BlurView>
            </>
          )}

          {leaderboard.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>TOP CREWS</Text>
              {leaderboard.slice(0, 8).map((c) => (
                <View key={c.id} style={styles.lbRow}>
                  <CrewLogo logoUrl={c.logo_url} fallbackColor={c.crew_color || ACCENT} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lbName}>{c.name}</Text>
                    <Text style={[styles.lbSub, { color: modeAccent(c.territory_mode) }]}>
                      {modeLabel(c.territory_mode)} · @{c.leader?.username}
                    </Text>
                  </View>
                  <Text style={styles.lbHeat}>{Number(c.heat_score || 0).toFixed(0)}</Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0a0612' },
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  backBtn: { marginRight: 10 },
  backBlur: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  headerText: { flex: 1 },
  title: { color: ACCENT, fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  subtitle: { color: 'rgba(255,255,255,0.45)', fontSize: 9, fontWeight: '800', marginTop: 2 },
  mapBtn: { padding: 8 },
  scroll: { padding: 16, paddingBottom: 40 },
  sectionTitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginTop: 20,
    marginBottom: 10,
  },
  crewCard: { borderRadius: 16, padding: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,215,0,0.25)' },
  crewCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  crewName: { color: '#fff', fontSize: 18, fontWeight: '900' },
  crewTag: { color: ACCENT, fontSize: 11, fontWeight: '800' },
  crewMode: { fontSize: 9, fontWeight: '900', marginTop: 4 },
  heatBox: { alignItems: 'center' },
  heatVal: { color: ACCENT, fontSize: 20, fontWeight: '900' },
  heatLbl: { color: 'rgba(255,255,255,0.4)', fontSize: 8, fontWeight: '800' },
  splitNote: { color: 'rgba(255,255,255,0.55)', fontSize: 11, marginTop: 12, lineHeight: 16 },
  inviteRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 8 },
  inviteCode: { flex: 1, color: ACCENT, fontSize: 22, fontWeight: '900', letterSpacing: 4 },
  inviteAction: { padding: 8 },
  inviteHint: { color: 'rgba(255,255,255,0.35)', fontSize: 10, marginTop: 6 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  memberName: { color: '#fff', fontSize: 14, fontWeight: '700', flex: 1 },
  youBadge: { color: '#00FF99', fontSize: 9, fontWeight: '900' },
  blockRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  blockDot: { width: 10, height: 10, borderRadius: 5 },
  blockText: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  hint: { color: 'rgba(255,255,255,0.45)', fontSize: 12, lineHeight: 18 },
  primaryBtn: { marginTop: 20, borderRadius: 14, overflow: 'hidden' },
  primaryGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  primaryText: { color: '#0a0612', fontWeight: '900', fontSize: 13, letterSpacing: 1 },
  secondaryBtn: { marginTop: 12, padding: 14, alignItems: 'center' },
  secondaryText: { color: 'rgba(255,255,255,0.6)', fontWeight: '800', fontSize: 12 },
  dangerBtn: { marginTop: 4, padding: 14, alignItems: 'center' },
  dangerText: { color: '#FF3B30', fontWeight: '800', fontSize: 12 },
  formCard: { borderRadius: 14, padding: 14, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  logoPickRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  logoPickText: { flex: 1 },
  logoPickTitle: { color: ACCENT, fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  logoPickHint: { color: 'rgba(255,255,255,0.45)', fontSize: 11, marginTop: 4 },
  colorHint: { color: 'rgba(255,255,255,0.4)', fontSize: 10, marginTop: 4 },
  input: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 10,
    padding: 12,
    color: '#fff',
    marginBottom: 10,
    fontSize: 15,
  },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  modePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
  },
  modePillText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  goldBtn: {
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  goldBtnText: { color: '#0a0612', fontWeight: '900', fontSize: 13, letterSpacing: 1 },
  lbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  lbName: { color: '#fff', fontSize: 14, fontWeight: '800' },
  lbSub: { fontSize: 10, fontWeight: '700', marginTop: 2 },
  lbHeat: { color: ACCENT, fontWeight: '900', fontSize: 14 },
  lockedRoot: { flex: 1, backgroundColor: '#0a0612' },
  lockedSafe: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  lockedTitle: { color: ACCENT, fontSize: 22, fontWeight: '900', marginTop: 16 },
  lockedBody: { color: 'rgba(255,255,255,0.55)', textAlign: 'center', marginTop: 12, lineHeight: 20 },
  lockedBtn: { marginTop: 24, paddingHorizontal: 24, paddingVertical: 12, borderWidth: 1, borderColor: ACCENT, borderRadius: 12 },
  lockedBtnText: { color: ACCENT, fontWeight: '900' },
});

export default TwinMapCrewsScreen;
