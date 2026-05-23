import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { TWIN_MAP_TERRITORY_MODES } from '../config/twinMapConfig';
import CrewLogo from './CrewLogo';
import TerritoryColorPicker from './TerritoryColorPicker';
import { territoryColorForProfile, withAlpha } from '../utils/territoryColor';

const TwinMapTerritorySheet = ({
  block,
  profile,
  userId,
  canClaim,
  claiming,
  linkingCrew,
  savingColor,
  hasCrewForMode,
  claimColor,
  onSelectClaimColor,
  onClose,
  onClaim,
  onLinkCrew,
  onViewProfile,
  onOpenCrews,
}) => {
  if (!block) return null;

  const isCreator = block.territory_mode === TWIN_MAP_TERRITORY_MODES.CREATOR;
  const accent = isCreator ? '#FF3399' : '#FF5F1F';
  const territoryLabel = isCreator ? 'CREATORS TERRITORY' : 'ARTISTS TERRITORY';
  const isMine = block.claimed_by === userId;
  const isOpen = !block.claimed_by;
  const previewColor = claimColor || territoryColorForProfile(profile, userId);
  const showColorPicker = (isOpen && canClaim) || isMine;

  return (
    <View style={styles.wrap}>
      <TouchableOpacity style={styles.scrim} activeOpacity={1} onPress={onClose} />
      <BlurView intensity={50} tint="dark" style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={[styles.territoryTag, { color: accent }]}>{territoryLabel}</Text>
        <Text style={styles.blockTitle}>
          {block.region?.name || 'REGION'} · BLOCK {block.grid_x + 1},{block.grid_y + 1}
        </Text>

        {block.claimed_by ? (
          <TouchableOpacity style={styles.ownerRow} onPress={onViewProfile} disabled={!block.owner?.id}>
            <View style={[styles.colorSwatch, { backgroundColor: block.claim_color || accent }]} />
            <View style={styles.ownerMeta}>
              <Text style={styles.ownerLabel}>{isMine ? 'YOUR TERRITORY' : 'CLAIMED BY'}</Text>
              <Text style={styles.ownerName}>@{block.owner?.username || 'unknown'}</Text>
            </View>
            {block.owner?.avatar_url ? (
              <Image source={{ uri: block.owner.avatar_url }} style={styles.avatar} />
            ) : null}
          </TouchableOpacity>
        ) : (
          <View style={styles.openBox}>
            <MaterialCommunityIcons name="grid" size={28} color={accent} />
            <Text style={styles.openText}>Open block — claim it with your color.</Text>
            <View style={[styles.previewSwatch, { backgroundColor: previewColor }]} />
            <Text style={styles.previewHint}>Your color: {previewColor}</Text>
          </View>
        )}

        {showColorPicker && onSelectClaimColor && (
          <TerritoryColorPicker
            value={previewColor}
            onSelect={onSelectClaimColor}
            accent={accent}
            compact
          />
        )}
        {savingColor && (
          <Text style={styles.savingColorHint}>Syncing color across your blocks…</Text>
        )}

        {block.crew ? (
          <View style={styles.crewRow}>
            <CrewLogo
              logoUrl={block.crew.logo_url}
              fallbackColor={block.crew.crew_color || accent}
              size={32}
            />
            <Text style={styles.crewLabel}>
              CREW · {block.crew.name}{block.crew.tag ? ` #${block.crew.tag}` : ''}
            </Text>
          </View>
        ) : null}

        <Text style={styles.monetize}>
          Territory blocks unlock crew revenue splits, sponsored tiles, and arena multipliers.
        </Text>

        {isMine && hasCrewForMode && !block.crew_id && onLinkCrew && (
          <TouchableOpacity style={styles.crewLinkBtn} disabled={linkingCrew} onPress={() => onLinkCrew(block)}>
            <Text style={styles.crewLinkText}>
              {linkingCrew ? 'LINKING…' : 'LINK BLOCK TO YOUR CREW'}
            </Text>
          </TouchableOpacity>
        )}

        {isMine && !hasCrewForMode && onOpenCrews && (
          <TouchableOpacity style={styles.crewJoinBtn} onPress={onOpenCrews}>
            <Text style={styles.crewJoinText}>CHARTER OR JOIN A MAP CREW</Text>
          </TouchableOpacity>
        )}

        {isOpen && canClaim && (
          <TouchableOpacity style={styles.claimBtn} disabled={claiming} onPress={() => onClaim(block, previewColor)}>
            <LinearGradient colors={[accent, `${accent}99`]} style={styles.claimGradient}>
              {claiming ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <MaterialCommunityIcons name="flag-variant" size={20} color="#fff" />
                  <Text style={styles.claimText}>CLAIM THIS BLOCK</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        )}

        {isOpen && !canClaim && (
          <Text style={styles.lockedHint}>
            {isCreator
              ? 'Enable Creator mode in Command Center to claim Creators Territory.'
              : 'Enable Artist mode in Command Center to claim Artists Territory.'}
          </Text>
        )}

        <TouchableOpacity style={styles.dismissBtn} onPress={onClose}>
          <Text style={styles.dismissText}>CLOSE</Text>
        </TouchableOpacity>
      </BlurView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', zIndex: 20 },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  territoryTag: { fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 4 },
  blockTitle: { color: '#fff', fontSize: 16, fontWeight: '900', marginBottom: 14 },
  ownerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  colorSwatch: { width: 36, height: 36, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  ownerMeta: { flex: 1 },
  ownerLabel: { color: 'rgba(255,255,255,0.45)', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  ownerName: { color: '#fff', fontSize: 15, fontWeight: '900', marginTop: 2 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  openBox: { alignItems: 'center', marginBottom: 14, gap: 8 },
  openText: { color: 'rgba(255,255,255,0.7)', fontSize: 13, textAlign: 'center', lineHeight: 18 },
  previewSwatch: { width: 48, height: 48, borderRadius: 10, marginTop: 6, borderWidth: 2, borderColor: '#fff' },
  previewHint: { color: 'rgba(255,255,255,0.45)', fontSize: 11, fontWeight: '700' },
  savingColorHint: { color: 'rgba(255,255,255,0.45)', fontSize: 10, textAlign: 'center', marginBottom: 8 },
  monetize: {
    color: 'rgba(0,255,153,0.85)',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 14,
    textAlign: 'center',
  },
  crewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,215,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
  },
  crewLabel: { color: '#FFD700', fontSize: 12, fontWeight: '800', flex: 1 },
  crewLinkBtn: {
    marginBottom: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.35)',
    alignItems: 'center',
  },
  crewLinkText: { color: '#FFD700', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  crewJoinBtn: { marginBottom: 12, alignItems: 'center' },
  crewJoinText: { color: 'rgba(255,215,0,0.85)', fontSize: 11, fontWeight: '800' },
  claimBtn: { borderRadius: 14, overflow: 'hidden', marginBottom: 10 },
  claimGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 14 },
  claimText: { color: '#fff', fontWeight: '900', fontSize: 12, letterSpacing: 1.5 },
  lockedHint: { color: 'rgba(255,255,255,0.5)', fontSize: 12, textAlign: 'center', marginBottom: 12, lineHeight: 17 },
  dismissBtn: { alignItems: 'center', paddingTop: 4 },
  dismissText: { color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
});

export { withAlpha };
export default TwinMapTerritorySheet;
