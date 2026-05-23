/** Command Center 2.0 — hub items, tabs, and grouped navigation. */

export const COMMAND_CENTER_VERSION = '2.0';

export const QUALITY_MODES = ['LOW', 'MID', 'HIGH', 'ULTRA 4K'];

export const FOLLOWER_THRESHOLDS = {
  ai_tools: 1000,
  feature_me: 5000,
  portal_3: 10000,
};

/** Creator / artist / blogger economy — hidden for original (fan) accounts. */
export const isCreatorEconomyProfile = (profile) => !!(
  profile?.is_creator || profile?.creator_mode_active ||
  profile?.is_artist || profile?.artist_mode_active ||
  profile?.is_blogger || profile?.blogger_mode_active
);

export const HUB_ITEMS = [
  { id: 'profile', icon: 'account-circle-outline', label: 'IDENTITY', screen: 'UserProfile', version: '1.0.0', color: '#00CCFF', category: 'identity' },
  { id: 'manifest_twin', icon: 'account-voice', label: 'MANIFEST', screen: 'AISelfCreator', trigger: 'creator_mode_active', version: '1.0.0', color: '#7B2FFF', category: 'create' },
  { id: 'studio', icon: 'auto-fix', label: 'STUDIO', screen: 'CreatorStudio', trigger: 'creator_mode_active', version: '1.0.0', color: '#FF3399', category: 'create' },
  { id: 'artist', icon: 'music-clef-treble', label: 'ARTIST', screen: 'ArtistPortal', trigger: 'artist_mode_active', version: '1.0.0', color: '#FF5F1F', category: 'create' },
  { id: 'twin_ai', icon: 'brain', label: 'TWIN AI', screen: 'TwinAI', version: '1.0.0', color: '#00FFCC', category: 'identity' },
  { id: 'ai_tools', icon: 'robot', label: 'AI TOOLS', screen: 'AITools', version: '1.0.0', color: '#00FFCC', category: 'create' },
  { id: 'story20', icon: 'camera-timer', label: 'STORY 2.0', screen: 'Camera', params: { initialMode: 'STORY 2.0' }, version: '2.9.5', color: '#FF3399', category: 'play' },
  { id: 'twin_map', icon: 'map-marker-radius', label: 'TWIN MAP', screen: 'TwinMap', version: '1.1.0', color: '#00FF99', category: 'map' },
  {
    id: 'creators_territory',
    icon: 'grid',
    label: 'CREATORS',
    screen: 'TwinMap',
    params: { initialLayer: 'creators_territory' },
    trigger: 'creator_mode_active',
    version: '1.1.0',
    color: '#FF3399',
    category: 'map',
  },
  {
    id: 'artists_territory',
    icon: 'grid-large',
    label: 'ARTISTS',
    screen: 'TwinMap',
    params: { initialLayer: 'artists_territory' },
    trigger: 'artist_mode_active',
    version: '1.1.0',
    color: '#FF5F1F',
    category: 'map',
  },
  {
    id: 'map_crews',
    icon: 'account-group-outline',
    label: 'CREWS',
    screen: 'TwinMapCrews',
    version: '1.0.0',
    color: '#FFD700',
    category: 'map',
  },
  { id: 'revenue', icon: 'wallet-outline', label: 'WALLET', screen: 'Wallet', version: '1.7.0', color: '#10B981', category: 'economy' },
  { id: 'coins', icon: 'circle-multiple', label: 'COINS', screen: 'Coins', version: '1.0.0', color: '#FF3399', category: 'economy' },
  { id: 'gamer', icon: 'gamepad-variant-outline', label: 'THE HUB', screen: 'GamerDashboard', version: '2.0.9', color: '#FF3399', category: 'play' },
  { id: 'twin_tv', icon: 'gamepad-variant', label: 'CLOUD GAMING', version: '1.0.0', color: '#00CCFF', category: 'play' },
  { id: 'staking', icon: 'lock-clock', label: 'STAKING', screen: 'Wallet', version: '3.0.1', color: '#FF3399', category: 'economy' },
  { id: 'blogger', icon: 'notebook-edit-outline', label: 'BLOGGERS', screen: 'BloggerDashboard', version: '1.0.0', color: '#FF9500', category: 'economy' },
  { id: 'owner_matrix', icon: 'shield-crown', label: 'OWNER HUB', isAdmin: true, isAction: true, action: 'owner_matrix', version: '1.0.0', color: '#FFD700', category: 'system' },
  { id: 'ota_update', icon: 'update', label: 'OTA GATE', isAction: true, action: 'ota_update', version: '1.0.0', color: '#00CCFF', category: 'system' },
];

export const HUB_CATEGORIES = [
  { id: 'identity', title: 'Identity & AI', accent: '#00CCFF' },
  { id: 'create', title: 'Create & Studio', accent: '#7B2FFF' },
  { id: 'map', title: 'Twin Map', accent: '#00FF99' },
  { id: 'economy', title: 'Economy', accent: '#10B981' },
  { id: 'play', title: 'Play & Stories', accent: '#FF3399' },
  { id: 'system', title: 'System', accent: '#00CCFF' },
];

/** Tab definitions for Command Center 2.0 navigation. */
export const COMMAND_CENTER_TABS = [
  { id: 'hub', label: 'Home', icon: 'home-variant', color: '#00CCFF', status: 'NEURAL SYSTEMS SYNCHRONIZED' },
  { id: 'tutorial', label: 'Guide', icon: 'school-outline', color: '#7B2FFF', status: 'NEURAL ONBOARDING SEQUENCE', hideWhenOnboarded: true },
  { id: 'perf', label: 'Perf', icon: 'speedometer', color: '#FF3399', status: 'AUDITING DIMENSIONAL FRAME PACING', group: 'engine' },
  { id: 'gfx', label: 'Visual', icon: 'cube-outline', color: '#7B2FFF', status: 'RENDERING SPATIAL UI NODES', group: 'engine' },
  { id: 'custom', label: 'Aura', icon: 'palette-outline', color: '#00FF99', status: 'MANIFESTING PERSONAL AURA', group: 'engine' },
  { id: 'artist', label: 'Artist', icon: 'music-note', color: '#FF5F1F', status: 'ACOUSTIC MUSIC DISTRIBUTION FORGE', group: 'creator' },
  { id: 'config', label: 'System', icon: 'cog-outline', color: '#00CCFF', status: 'CONFIGURING REGISTRY GATEWAYS', group: 'system' },
  { id: 'owner', label: 'Owner', icon: 'shield-crown', color: '#FFD700', status: 'MASTER ARCHITECT OVERRIDE', adminOnly: true },
];

export const TAB_STATUS = Object.fromEntries(
  COMMAND_CENTER_TABS.map((t) => [t.id, t.status]),
);

export const getCommandCenterTab = (tabId) =>
  COMMAND_CENTER_TABS.find((t) => t.id === tabId) ?? COMMAND_CENTER_TABS[0];

export const HUB_ALWAYS_VISIBLE = [
  'ota_update',
  'twin_tv',
  'ai_tools',
  'twin_map',
  'creators_territory',
  'artists_territory',
  'map_crews',
  'manifest_twin',
  'studio',
];
