import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
let MapView = null;
let Marker = null;
let Polygon = null;
let PROVIDER_DEFAULT = null;
try {
  const RNMaps = require('react-native-maps');
  MapView = RNMaps.default;
  Marker = RNMaps.Marker;
  Polygon = RNMaps.Polygon;
  PROVIDER_DEFAULT = RNMaps.PROVIDER_DEFAULT;
} catch (e) {
  console.warn('[TwinMap] react-native-maps not available in this build:', e.message);
}
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../hooks/useTheme';
import { useAuthStore } from '../store/useAuthStore';
import { twinMapService } from '../services/twinMapService';
import { mapCrewService } from '../services/mapCrewService';
import TwinMapTerritorySheet, { withAlpha } from '../components/TwinMapTerritorySheet';
import {
  TWIN_MAP_DEFAULT_REGION,
  TWIN_MAP_LAYERS,
  TWIN_MAP_PRODUCT,
  TWIN_MAP_TERRITORY_MODES,
} from '../config/twinMapConfig';
import {
  canAccessTwinMapBeta,
  canAdminTwinMap,
  canParticipateArtistMap,
  canParticipateCreatorMap,
} from '../utils/twinMapAccess';
import { isExpoLocationAvailable, resolveMapCenterRegion } from '../utils/safeLocation';
import { territoryColorForProfile } from '../utils/territoryColor';

const LAYER_OPTIONS = [
  { id: TWIN_MAP_LAYERS.ALL, label: 'ALL' },
  { id: TWIN_MAP_LAYERS.CREATORS_TERRITORY, label: 'CREATORS' },
  { id: TWIN_MAP_LAYERS.ARTISTS_TERRITORY, label: 'ARTISTS' },
  { id: TWIN_MAP_LAYERS.CREATOR, label: 'ARENAS' },
];

function resolveInitialLayer(route) {
  const layer = route?.params?.initialLayer;
  if (layer === TWIN_MAP_LAYERS.CREATORS_TERRITORY || layer === 'creators_territory') {
    return TWIN_MAP_LAYERS.CREATORS_TERRITORY;
  }
  if (layer === TWIN_MAP_LAYERS.ARTISTS_TERRITORY || layer === 'artists_territory') {
    return TWIN_MAP_LAYERS.ARTISTS_TERRITORY;
  }
  return TWIN_MAP_LAYERS.ALL;
}

function arenaAccent(arena) {
  return arena?.mode === 'creator' ? '#FF3399' : '#FF5F1F';
}

function formatPrize(arena) {
  const parts = [];
  if (arena.prize_tc > 0) parts.push(`${arena.prize_tc} TC`);
  if (arena.prize_usd > 0) parts.push(`$${Number(arena.prize_usd).toFixed(0)}`);
  return parts.length ? parts.join(' · ') : 'Glory + boost';
}

function territoryPolygonCoords(block) {
  const h = block.half_lat ?? 1.15;
  const w = block.half_lng ?? 1.15;
  const lat = block.center_lat;
  const lng = block.center_lng;
  return [
    { latitude: lat + h, longitude: lng - w },
    { latitude: lat + h, longitude: lng + w },
    { latitude: lat - h, longitude: lng + w },
    { latitude: lat - h, longitude: lng - w },
  ];
}

const TwinMapScreen = ({ navigation, route }) => {
  const { vibe } = useTheme();
  const user = useAuthStore((s) => s?.user);
  const profile = useAuthStore((s) => s?.profile);
  const setProfilePatch = useAuthStore((s) => s?.updateProfile);
  const hasAccess = useMemo(() => canAccessTwinMapBeta(user, profile), [user, profile]);
  const isAdmin = useMemo(() => canAdminTwinMap(user, profile), [user, profile]);
  const canClaimCreator = useMemo(() => canParticipateCreatorMap(profile), [profile]);
  const canClaimArtist = useMemo(() => canParticipateArtistMap(profile), [profile]);

  const [loading, setLoading] = useState(true);
  const [layer, setLayer] = useState(() => resolveInitialLayer(route));
  const [regions, setRegions] = useState([]);
  const [arenas, setArenas] = useState([]);
  const [territories, setTerritories] = useState([]);
  const [broadcasts, setBroadcasts] = useState([]);
  const [mapProgress, setMapProgress] = useState(null);
  const [selectedArenaId, setSelectedArenaId] = useState(null);
  const [selectedBlock, setSelectedBlock] = useState(null);
  const [claimingBlock, setClaimingBlock] = useState(false);
  const [linkingCrew, setLinkingCrew] = useState(false);
  const [savingColor, setSavingColor] = useState(false);
  const [claimColor, setClaimColor] = useState(null);
  const [myCrewModes, setMyCrewModes] = useState({ creator: false, artist: false });
  const [mapRegion, setMapRegion] = useState(TWIN_MAP_DEFAULT_REGION);
  const [locationGranted, setLocationGranted] = useState(false);
  const hasDeviceLocation = isExpoLocationAvailable();

  const loadMap = useCallback(async () => {
    try {
      const [r, a, t, b, progress] = await Promise.all([
        twinMapService.fetchRegions(),
        twinMapService.fetchActiveArenas(),
        twinMapService.fetchTerritoryBlocks(),
        twinMapService.fetchArtistBroadcasts(),
        twinMapService.fetchMapProgress().catch(() => null),
      ]);
      setRegions(r);
      setArenas(a);
      setTerritories(t);
      setBroadcasts(b);
      setMapProgress(progress);
    } catch (e) {
      console.warn('[TwinMap] load failed:', e.message);
      Alert.alert(
        'Twin Map',
        e.message || 'Failed to load map data. Apply migration 20260523000001_twin_map_territories.sql.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMyCrews = useCallback(async () => {
    if (!user?.id) return;
    try {
      const rows = await mapCrewService.fetchMyMemberships(user.id);
      const active = rows.filter((r) => r.crew?.is_active);
      setMyCrewModes({
        creator: active.some((r) => r.crew?.territory_mode === TWIN_MAP_TERRITORY_MODES.CREATOR),
        artist: active.some((r) => r.crew?.territory_mode === TWIN_MAP_TERRITORY_MODES.ARTIST),
      });
    } catch (_) {
      setMyCrewModes({ creator: false, artist: false });
    }
  }, [user?.id]);

  useEffect(() => {
    setClaimColor(territoryColorForProfile(profile, user?.id));
  }, [profile?.map_territory_color, profile?.id, user?.id]);

  const handleSelectClaimColor = useCallback(async (hex) => {
    setClaimColor(hex);
    setSavingColor(true);
    Haptics.selectionAsync();
    try {
      const saved = await twinMapService.setTerritoryColor(hex);
      setClaimColor(saved);
      await setProfilePatch?.({ map_territory_color: saved });
      const blocks = await twinMapService.fetchTerritoryBlocks();
      setTerritories(blocks);
      if (selectedBlock?.claimed_by === user?.id) {
        const updated = blocks.find((t) => t.id === selectedBlock.id);
        if (updated) setSelectedBlock(updated);
      }
    } catch (e) {
      Alert.alert('Color sync failed', e.message);
      setClaimColor(territoryColorForProfile(profile, user?.id));
    } finally {
      setSavingColor(false);
    }
  }, [profile, user?.id, selectedBlock, setProfilePatch]);

  useEffect(() => {
    if (!hasAccess) return;
    loadMap();
    loadMyCrews();
    const unsub = twinMapService.subscribeMapUpdates(() => {
      loadMap();
      loadMyCrews();
    });
    return unsub;
  }, [hasAccess, loadMap, loadMyCrews]);

  useEffect(() => {
    if (!hasAccess) return;
    let cancelled = false;
    resolveMapCenterRegion(TWIN_MAP_DEFAULT_REGION, { requestIfNeeded: false }).then((region) => {
      if (!cancelled) {
        setMapRegion(region);
        const usedGps =
          Math.abs(region.latitude - TWIN_MAP_DEFAULT_REGION.latitude) > 0.5 ||
          Math.abs(region.longitude - TWIN_MAP_DEFAULT_REGION.longitude) > 0.5;
        setLocationGranted(usedGps);
      }
    });
    return () => { cancelled = true; };
  }, [hasAccess]);

  const showTerritories = useMemo(
    () =>
      layer === TWIN_MAP_LAYERS.ALL ||
      layer === TWIN_MAP_LAYERS.CREATORS_TERRITORY ||
      layer === TWIN_MAP_LAYERS.ARTISTS_TERRITORY,
    [layer],
  );

  const showArenas = useMemo(
    () => layer === TWIN_MAP_LAYERS.ALL || layer === TWIN_MAP_LAYERS.CREATOR || layer === TWIN_MAP_LAYERS.ARTIST,
    [layer],
  );

  const visibleTerritories = useMemo(() => {
    if (layer === TWIN_MAP_LAYERS.CREATORS_TERRITORY) {
      return territories.filter((t) => t.territory_mode === TWIN_MAP_TERRITORY_MODES.CREATOR);
    }
    if (layer === TWIN_MAP_LAYERS.ARTISTS_TERRITORY) {
      return territories.filter((t) => t.territory_mode === TWIN_MAP_TERRITORY_MODES.ARTIST);
    }
    return territories;
  }, [territories, layer]);

  const visibleArenas = useMemo(() => {
    if (layer === TWIN_MAP_LAYERS.CREATOR) return arenas;
    if (layer === TWIN_MAP_LAYERS.CREATORS_TERRITORY) {
      return arenas.filter((a) => a.mode === 'creator');
    }
    if (layer === TWIN_MAP_LAYERS.ARTISTS_TERRITORY) {
      return arenas.filter((a) => a.mode === 'artist');
    }
    if (layer === TWIN_MAP_LAYERS.ARTIST) return arenas.filter((a) => a.mode === 'artist');
    return arenas;
  }, [arenas, layer]);

  const myTerritoryCount = useMemo(
    () => territories.filter((t) => t.claimed_by === user?.id).length,
    [territories, user?.id],
  );

  const selectedArena = useMemo(
    () => visibleArenas.find((a) => a.id === selectedArenaId) || null,
    [visibleArenas, selectedArenaId],
  );

  useEffect(() => {
    if (selectedArenaId && !visibleArenas.some((a) => a.id === selectedArenaId)) {
      setSelectedArenaId(null);
    }
  }, [visibleArenas, selectedArenaId]);

  const focusArena = useCallback((arena) => {
    const reg = arena?.region;
    if (!reg) return;
    setSelectedArenaId(arena.id);
    setSelectedBlock(null);
    setMapRegion({
      latitude: reg.center_lat,
      longitude: reg.center_lng,
      latitudeDelta: reg.map_zoom || 4,
      longitudeDelta: reg.map_zoom || 4,
    });
  }, []);

  const focusBlock = useCallback((block) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedBlock(block);
    setSelectedArenaId(null);
    setMapRegion({
      latitude: block.center_lat,
      longitude: block.center_lng,
      latitudeDelta: 6,
      longitudeDelta: 6,
    });
  }, []);

  const openArena = (arena) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate('TwinMapArena', { arenaId: arena.id });
  };

  const handleClaimBlock = async (block, previewColor) => {
    setClaimingBlock(true);
    try {
      await twinMapService.claimTerritoryBlock(block.id, previewColor);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await loadMap();
      setSelectedBlock(null);
      Alert.alert(
        'Territory claimed',
        `Your block is live in ${block.territory_mode === 'creator' ? 'Creators' : 'Artists'} Territory — color ${previewColor}. Link it to your crew from the block sheet.`,
      );
    } catch (e) {
      Alert.alert('Claim failed', e.message);
    } finally {
      setClaimingBlock(false);
    }
  };

  const recenterMap = () => {
    Haptics.selectionAsync();
    resolveMapCenterRegion(TWIN_MAP_DEFAULT_REGION, { requestIfNeeded: true }).then((region) => {
      setMapRegion(region);
      const usedGps =
        Math.abs(region.latitude - TWIN_MAP_DEFAULT_REGION.latitude) > 0.5 ||
        Math.abs(region.longitude - TWIN_MAP_DEFAULT_REGION.longitude) > 0.5;
      setLocationGranted(usedGps);
    });
  };

  const handleAdminSettle = () => {
    const active = arenas.filter((a) => a.status === 'active' && a.mode === 'creator');
    if (!active.length) {
      Alert.alert('Admin', 'No active creator arenas to settle.');
      return;
    }
    Alert.alert(
      'Settle arena',
      `Settle "${active[0].title}"? Awards TC/USD to top video entry.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Settle',
          style: 'destructive',
          onPress: async () => {
            try {
              await twinMapService.settleArena(active[0].id);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              loadMap();
              Alert.alert('Settled', 'Arena prizes distributed to the top creator entry.');
            } catch (e) {
              Alert.alert('Error', e.message);
            }
          },
        },
      ],
    );
  };

  const canClaimSelected =
    selectedBlock?.territory_mode === TWIN_MAP_TERRITORY_MODES.CREATOR ? canClaimCreator : canClaimArtist;

  const hasCrewForSelected = selectedBlock
    ? selectedBlock.territory_mode === TWIN_MAP_TERRITORY_MODES.CREATOR
      ? myCrewModes.creator
      : myCrewModes.artist
    : false;

  const handleLinkBlockToCrew = async (block) => {
    setLinkingCrew(true);
    try {
      await twinMapService.assignBlockToCrew(block.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const blocks = await twinMapService.fetchTerritoryBlocks();
      setTerritories(blocks);
      const updated = blocks.find((t) => t.id === block.id);
      if (updated) setSelectedBlock(updated);
      loadMyCrews();
      Alert.alert('Crew linked', 'This block now counts toward your crew heat score.');
    } catch (e) {
      Alert.alert('Link failed', e.message);
    } finally {
      setLinkingCrew(false);
    }
  };

  if (!hasAccess) {
    return (
      <View style={styles.lockRoot}>
        <StatusBar style="light" />
        <LinearGradient colors={['#050810', '#0a1220', '#020205']} style={StyleSheet.absoluteFill} />
        <SafeAreaView style={styles.lockSafe}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color="#fff" />
          </TouchableOpacity>
          <MaterialCommunityIcons name="map-marker-radius" size={56} color="#00FF99" />
          <Text style={styles.lockTitle}>TWIN MAP</Text>
          <Text style={styles.lockDesc}>Sign in and complete your profile to open the live competition map.</Text>
        </SafeAreaView>
      </View>
    );
  }

  if (!MapView) {
    return (
      <View style={styles.lockRoot}>
        <StatusBar style="light" />
        <LinearGradient colors={['#050810', '#0a1220', '#020205']} style={StyleSheet.absoluteFill} />
        <SafeAreaView style={styles.lockSafe}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-back" size={22} color="#fff" />
          </TouchableOpacity>
          <MaterialCommunityIcons name="map-marker-off" size={56} color="#FF3399" />
          <Text style={styles.lockTitle}>MAP UNAVAILABLE</Text>
          <Text style={styles.lockDesc}>
            Twin Map requires a custom dev build. React Native Maps is not supported in Expo Go.
          </Text>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <MapView
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        region={mapRegion}
        onRegionChangeComplete={setMapRegion}
        showsUserLocation={hasDeviceLocation && locationGranted}
        showsCompass
        customMapStyle={DARK_MAP_STYLE}
      >
        {showTerritories &&
          Polygon &&
          visibleTerritories
            .filter((b) => b.claimed_by && b.claim_color)
            .map((block) => (
              <Polygon
                key={`poly-${block.id}`}
                coordinates={territoryPolygonCoords(block)}
                fillColor={withAlpha(block.crew?.crew_color || block.claim_color, 0.38)}
                strokeColor={block.crew?.crew_color || block.claim_color}
                strokeWidth={block.crew_id ? 3 : 2}
                tappable
                onPress={() => focusBlock(block)}
              />
            ))}

        {showTerritories &&
          visibleTerritories
            .filter((b) => !b.claimed_by)
            .map((block) => {
              const isCreator = block.territory_mode === TWIN_MAP_TERRITORY_MODES.CREATOR;
              return (
                <Marker
                  key={`open-${block.id}`}
                  coordinate={{ latitude: block.center_lat, longitude: block.center_lng }}
                  onPress={() => focusBlock(block)}
                >
                  <View style={[styles.openBlockPin, { borderColor: isCreator ? '#FF3399' : '#FF5F1F' }]}>
                    <MaterialCommunityIcons name="plus-box-outline" size={16} color={isCreator ? '#FF3399' : '#FF5F1F'} />
                  </View>
                </Marker>
              );
            })}

        {showArenas &&
          visibleArenas.map((arena) => {
            const reg = arena.region;
            if (!reg) return null;
            const isCreator = arena.mode === 'creator';
            const isSelected = arena.id === selectedArenaId;
            return (
              <Marker
                key={arena.id}
                coordinate={{ latitude: reg.center_lat, longitude: reg.center_lng }}
                onPress={() => focusArena(arena)}
              >
                <View
                  style={[
                    styles.arenaPin,
                    { borderColor: isCreator ? '#FF3399' : '#FF5F1F' },
                    isSelected && styles.arenaPinSelected,
                  ]}
                >
                  <MaterialCommunityIcons
                    name={isCreator ? 'video-vintage' : 'broadcast'}
                    size={18}
                    color={isCreator ? '#FF3399' : '#FF5F1F'}
                  />
                </View>
              </Marker>
            );
          })}

        {(layer === TWIN_MAP_LAYERS.ALL || layer === TWIN_MAP_LAYERS.ARTIST || layer === TWIN_MAP_LAYERS.ARTISTS_TERRITORY) &&
          broadcasts.map((b) => (
            <Marker
              key={b.id}
              coordinate={{ latitude: b.lat, longitude: b.lng }}
              onPress={() => {
                if (b.arena_id) {
                  const arena = arenas.find((a) => a.id === b.arena_id);
                  if (arena) focusArena(arena);
                  else openArena({ id: b.arena_id, mode: 'artist', title: b.arena?.title });
                }
              }}
            >
              <View style={[styles.livePin, { borderColor: '#7B2FFF' }]}>
                <Text style={styles.livePinText}>LIVE</Text>
              </View>
            </Marker>
          ))}
      </MapView>

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View>
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.goBack();
              }}
            >
              <BlurView intensity={30} tint="dark" style={styles.backBlur}>
                <Ionicons name="chevron-back" size={22} color="#fff" />
              </BlurView>
            </TouchableOpacity>
            <View style={styles.titleBlock}>
              <Text style={styles.title}>TWIN MAP</Text>
              <Text style={styles.subtitle}>
                {TWIN_MAP_PRODUCT.codename}
                {myTerritoryCount > 0 ? ` · ${myTerritoryCount} BLOCK${myTerritoryCount === 1 ? '' : 'S'}` : ''}
              </Text>
            </View>
            <TouchableOpacity style={styles.recenterBtn} onPress={recenterMap}>
              <MaterialCommunityIcons name="crosshairs-gps" size={20} color="#00FF99" />
            </TouchableOpacity>
            {isAdmin && (
              <TouchableOpacity style={styles.adminBtn} onPress={handleAdminSettle}>
                <MaterialCommunityIcons name="gavel" size={20} color="#FFD700" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={styles.crewsBanner}
            activeOpacity={0.85}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.navigate('TwinMapCrews');
            }}
          >
            <BlurView intensity={35} tint="dark" style={styles.crewsBlur}>
              <MaterialCommunityIcons name="account-group" size={18} color="#FFD700" />
              <Text style={styles.crewsText}>MAP CREWS · CHARTER · JOIN · LINK BLOCKS</Text>
              <Ionicons name="chevron-forward" size={14} color="#FFD700" />
            </BlurView>
          </TouchableOpacity>

          {mapProgress != null && (
            <View style={styles.progressRow}>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.min(100, mapProgress)}%` }]} />
              </View>
              <Text style={styles.progressText}>{mapProgress}% ROLLOUT</Text>
            </View>
          )}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.layerRow}>
            {LAYER_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={[styles.layerPill, layer === opt.id && { backgroundColor: vibe.primary }]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setLayer(opt.id);
                  setSelectedBlock(null);
                }}
              >
                <Text style={[styles.layerText, layer === opt.id && { color: '#fff' }]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.pitch}>{TWIN_MAP_PRODUCT.monetizationPitch}</Text>

          {loading && (
            <View style={styles.loadingBox}>
              <ActivityIndicator color="#00FF99" />
              <Text style={styles.loadingText}>Syncing territories & arenas…</Text>
            </View>
          )}
        </View>

        <View style={styles.bottomPanel} pointerEvents="box-none">
          {selectedArena && (
            <TouchableOpacity
              activeOpacity={0.92}
              style={styles.selectedCard}
              onPress={() => openArena(selectedArena)}
            >
              <BlurView intensity={45} tint="dark" style={styles.selectedBlur}>
                <View style={styles.selectedHeader}>
                  <MaterialCommunityIcons
                    name={selectedArena.mode === 'creator' ? 'video-vintage' : 'broadcast'}
                    size={20}
                    color={arenaAccent(selectedArena)}
                  />
                  <Text style={styles.selectedTitle} numberOfLines={1}>
                    {selectedArena.title}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color="#00FF99" />
                </View>
                <Text style={styles.selectedPrize}>{formatPrize(selectedArena)}</Text>
                <Text style={styles.selectedHint}>Tap for prizes & leaderboard</Text>
              </BlurView>
            </TouchableOpacity>
          )}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.arenaRail}
            style={styles.arenaRailScroll}
          >
            {showTerritories &&
              visibleTerritories.slice(0, 12).map((block) => {
                const isCreator = block.territory_mode === TWIN_MAP_TERRITORY_MODES.CREATOR;
                const accent = block.claim_color || (isCreator ? '#FF3399' : '#FF5F1F');
                const isMine = block.claimed_by === user?.id;
                return (
                  <TouchableOpacity
                    key={block.id}
                    style={[styles.arenaCard, selectedBlock?.id === block.id && { borderColor: accent }]}
                    onPress={() => focusBlock(block)}
                  >
                    <BlurView intensity={40} tint="dark" style={styles.arenaCardBlur}>
                      <View style={[styles.arenaModeDot, { backgroundColor: accent }]} />
                      <Text style={styles.arenaCardTitle} numberOfLines={2}>
                        {block.claimed_by
                          ? `@${block.owner?.username || 'claimed'}`
                          : `OPEN ${isCreator ? 'CREATOR' : 'ARTIST'} BLOCK`}
                      </Text>
                      <Text style={[styles.arenaCardPrize, { color: accent }]}>
                        {block.region?.name} · {block.grid_x + 1},{block.grid_y + 1}
                      </Text>
                      {isMine && <Text style={styles.mineTag}>YOUR COLOR ON MAP</Text>}
                    </BlurView>
                  </TouchableOpacity>
                );
              })}
            {showArenas &&
              visibleArenas.map((arena) => {
                const accent = arenaAccent(arena);
                const isSelected = arena.id === selectedArenaId;
                return (
                  <TouchableOpacity
                    key={arena.id}
                    style={[styles.arenaCard, isSelected && { borderColor: accent }]}
                    onPress={() => focusArena(arena)}
                    onLongPress={() => openArena(arena)}
                  >
                    <BlurView intensity={40} tint="dark" style={styles.arenaCardBlur}>
                      <View style={[styles.arenaModeDot, { backgroundColor: accent }]} />
                      <Text style={styles.arenaCardTitle} numberOfLines={2}>
                        {arena.title}
                      </Text>
                      <Text style={[styles.arenaCardPrize, { color: accent }]}>{formatPrize(arena)}</Text>
                      <Text style={styles.arenaCardRegion}>{arena.region?.name || 'GLOBAL'}</Text>
                    </BlurView>
                  </TouchableOpacity>
                );
              })}
            {!showTerritories && !showArenas && (
              <BlurView intensity={35} tint="dark" style={styles.emptyRail}>
                <Text style={styles.emptyRailText}>Select a layer to explore the map.</Text>
              </BlurView>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>

      <TwinMapTerritorySheet
        block={selectedBlock}
        profile={profile}
        userId={user?.id}
        canClaim={canClaimSelected}
        claiming={claimingBlock}
        linkingCrew={linkingCrew}
        savingColor={savingColor}
        hasCrewForMode={hasCrewForSelected}
        claimColor={claimColor}
        onSelectClaimColor={handleSelectClaimColor}
        onClose={() => setSelectedBlock(null)}
        onClaim={handleClaimBlock}
        onLinkCrew={handleLinkBlockToCrew}
        onOpenCrews={() => navigation.navigate('TwinMapCrews')}
        onViewProfile={() => {
          if (selectedBlock?.owner?.id) {
            navigation.navigate('UserProfile', { userId: selectedBlock.owner.id });
          }
        }}
      />
    </View>
  );
};

const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#0d1117' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6b7280' }] },
  { elementType: 'water', stylers: [{ color: '#050810' }] },
];

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#030508' },
  overlay: { flex: 1, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 4 },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  backBlur: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleBlock: { flex: 1, alignItems: 'center' },
  title: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 2 },
  subtitle: { color: '#00FF99', fontSize: 7, fontWeight: '800', letterSpacing: 1, marginTop: 2, textAlign: 'center' },
  recenterBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,255,153,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0,255,153,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 4,
  },
  adminBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderWidth: 1,
    borderColor: '#FFD700',
    justifyContent: 'center',
    alignItems: 'center',
  },
  crewsBanner: { marginHorizontal: 16, marginTop: 6, borderRadius: 12, overflow: 'hidden' },
  crewsBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.35)',
  },
  crewsText: { flex: 1, color: '#FFD700', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 6,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#00FF99', borderRadius: 2 },
  progressText: { color: 'rgba(255,255,255,0.45)', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  layerRow: { flexDirection: 'row', gap: 8, marginTop: 8, paddingHorizontal: 12 },
  layerPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  layerText: { color: 'rgba(255,255,255,0.6)', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  pitch: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 8,
    marginHorizontal: 20,
    lineHeight: 14,
  },
  loadingBox: { alignSelf: 'center', alignItems: 'center', gap: 8, marginTop: 12 },
  loadingText: { color: 'rgba(255,255,255,0.5)', fontSize: 11 },
  bottomPanel: { marginBottom: 8 },
  selectedCard: { marginHorizontal: 16, marginBottom: 10, borderRadius: 14, overflow: 'hidden' },
  selectedBlur: { padding: 12, borderWidth: 1, borderColor: 'rgba(0,255,153,0.3)' },
  selectedHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectedTitle: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '900' },
  selectedPrize: { color: '#00FF99', fontSize: 12, fontWeight: '800', marginTop: 6 },
  selectedHint: { color: 'rgba(255,255,255,0.45)', fontSize: 10, marginTop: 4 },
  arenaRailScroll: { maxHeight: 130 },
  arenaRail: { paddingHorizontal: 16, gap: 10, paddingBottom: 4 },
  arenaCard: {
    width: 168,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  arenaCardBlur: { padding: 12, minHeight: 108 },
  arenaModeDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 8 },
  arenaCardTitle: { color: '#fff', fontSize: 11, fontWeight: '900', lineHeight: 14, marginBottom: 6 },
  arenaCardPrize: { fontSize: 10, fontWeight: '800' },
  arenaCardRegion: { color: 'rgba(255,255,255,0.4)', fontSize: 9, marginTop: 6, fontWeight: '700' },
  mineTag: { color: '#00FF99', fontSize: 8, fontWeight: '900', marginTop: 6, letterSpacing: 0.5 },
  emptyRail: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  emptyRailText: { color: 'rgba(255,255,255,0.5)', fontSize: 12 },
  openBlockPin: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 6,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  arenaPin: {
    backgroundColor: 'rgba(0,0,0,0.75)',
    padding: 8,
    borderRadius: 20,
    borderWidth: 2,
  },
  arenaPinSelected: {
    transform: [{ scale: 1.15 }],
    shadowColor: '#00FF99',
    shadowOpacity: 0.8,
    shadowRadius: 8,
  },
  livePin: {
    backgroundColor: '#7B2FFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#fff',
  },
  livePinText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  lockRoot: { flex: 1 },
  lockSafe: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  lockTitle: { color: '#fff', fontSize: 22, fontWeight: '900', letterSpacing: 2, marginTop: 20 },
  lockDesc: { color: 'rgba(255,255,255,0.5)', fontSize: 14, textAlign: 'center', marginTop: 12, lineHeight: 20 },
});

export default TwinMapScreen;
