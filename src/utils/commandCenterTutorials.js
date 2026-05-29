/** Command Center per-tab tutorial content (onboarding pager + Info modal). */

export const ONBOARDING_TAB_IDS = ['hub', 'trending', 'perf', 'gfx', 'custom', 'artist', 'config'];

export const COMMAND_CENTER_TUTORIALS = {
  hub: {
    tabId: 'hub',
    title: 'NEURAL NEXUS',
    subtitle: 'ROUTING & IDENTITY',
    desc: 'The central hub for routing, identity parameters, and studio portals.',
    icon: 'globe-outline',
    colors: ['rgba(0,204,255,0.9)', 'rgba(0,204,255,0.1)'],
    borderColor: '#00CCFF',
    iconColor: '#00CCFF',
    bullets: [
      'First-time tour: visit every Command Center section to claim 500 starter Twin Credits.',
      'Live HUD: followers, Twin Coins (creators), and earnings at a glance.',
      'Quick Access: up to 3 pinned shortcuts — long-press cards on Trending to add them here.',
      'Creators: MANIFEST (photo training), STUDIO (live summon), and AI TOOLS (full cognitive suite).',
      'AI Tools opens Twin AI, Story AI, Game Forge, KidMe, and twin pipeline status chips.',
      'Twin Map: geo arenas, territory blocks, and Map Crews (charter, invite code, link blocks).',
      'Follower gate: 1,000 followers unlocks AI Tools (owner bypass). Feature Me and Portal 3 use higher thresholds.',
    ],
  },
  trending: {
    tabId: 'trending',
    title: 'TRENDING',
    subtitle: 'MUST-TRY NOW',
    desc: 'New features and pulses the network is manifesting right now.',
    icon: 'trending-up',
    colors: ['rgba(255,149,0,0.9)', 'rgba(255,149,0,0.1)'],
    borderColor: '#FF9500',
    iconColor: '#FF9500',
    bullets: [
      'Complete the first-time tour here to earn 500 starter Twin Credits.',
      'Curated spotlights: Future You, KidMe, Day & Night Glow, Shorts, Live, Blogger, and more.',
      'Tap TRY NOW to launch — locked nodes show what to unlock next.',
      'Long-press any spotlight to pin it under Home → Quick Access.',
      'Day & Night Glow opens the Glow tab for phosphor presets.',
    ],
  },
  perf: {
    tabId: 'perf',
    title: 'DIMENSIONAL PACING',
    subtitle: 'SYSTEM TELEMETRY',
    desc: 'Unshackle hardware limits and monitor live dimensional diagnostics.',
    icon: 'speedometer',
    colors: ['rgba(255,51,153,0.9)', 'rgba(255,51,153,0.1)'],
    borderColor: '#FF3399',
    iconColor: '#FF3399',
    bullets: [
      'Refresh Rate: choose 30 FPS ECO, 60 FPS standard, or 120 FPS ULTRA pacing.',
      'Frame Lock Range: RAM-based min/max FPS lock status from the neural engine.',
      'Neural Efficiency Score: composite telemetry from FPS, fidelity, and lock state.',
      'Initiate Neural Audit: refresh stats and latency sampling on demand.',
      'Hardware Manifest: OS, memory, and Spectral engine version readout.',
    ],
  },
  gfx: {
    tabId: 'gfx',
    title: 'SPATIAL RENDERING',
    subtitle: 'VISUAL FREQUENCY',
    desc: 'Calibrate graphic fidelity, visual nodes, and spatial interface depth.',
    icon: 'cube',
    colors: ['rgba(123,47,255,0.9)', 'rgba(123,47,255,0.1)'],
    borderColor: '#7B2FFF',
    iconColor: '#7B2FFF',
    bullets: [
      'Rendering Quality: LOW, MID, HIGH, or ULTRA 4K fidelity tiers.',
      'Fidelity Mode: PERFORMANCE, BALANCED, or FIDELITY with power impact labels.',
      'Visual Nodes: Light Up, Ray Tracing, 3D Depth, Spatial UI, Body Reflections.',
      'Core Load meter and synergy combos when multiple nodes are active.',
      '3D Parallax slider: horizontal L–R kinetic strength when Spatial UI is on.',
      'Advanced Neural Hub: deep rendering controls in a dedicated overlay.',
    ],
  },
  custom: {
    tabId: 'custom',
    title: 'AURA MANIFESTATION',
    subtitle: 'AESTHETIC OVERRIDES',
    desc: 'Override themes, vibe colors, aura effects, and tactile resonance.',
    icon: 'color-palette',
    colors: ['rgba(0,255,153,0.9)', 'rgba(0,255,153,0.1)'],
    borderColor: '#00FF99',
    iconColor: '#00FF99',
    bullets: [
      'Primary & Secondary Core: palette picks for global vibe injection.',
      'Glow Intensity slider: master aura brightness on the live ring preview.',
      'Aura Dust & Audio Reactive: particle and waveform-linked aura scaling.',
      'Neural Presets: one-tap Hyper-Glow, Eco, Ethereal, Spectral, and more.',
      'Astronomical Theme: auto day/night sync or manual Solar / Midnight cores.',
      'Pulse Speed & Tactile Resonance: rhythm slider and haptic waveform patterns.',
      'Acoustic Vibe Sync: aura follows speaker streams when enabled.',
    ],
  },
  artist: {
    tabId: 'artist',
    title: 'ACOUSTIC FORGE',
    subtitle: 'SONIC DISTRIBUTION',
    desc: 'For neural artists: streams, royalties, and release management.',
    icon: 'musical-notes',
    colors: ['rgba(255,215,0,0.9)', 'rgba(255,215,0,0.1)'],
    borderColor: '#FFD700',
    iconColor: '#FFD700',
    bullets: [
      'Distribution banner: acoustic forge status and brand tier.',
      'Stats matrix: global streams, earned TC, and active sound counts.',
      'Active Releases: track title, BPM, streams, and approval status per song.',
      'Launch Music Uploader: opens Artist Portal for new submissions.',
    ],
  },
  config: {
    tabId: 'config',
    title: 'REGISTRY GATEWAYS',
    subtitle: 'DEEP CORE SETTINGS',
    desc: 'Toggle hub menu nodes and secure the registry manifest.',
    icon: 'hardware-chip',
    colors: ['rgba(255,95,31,0.9)', 'rgba(255,95,31,0.1)'],
    borderColor: '#FF5F1F',
    iconColor: '#FF5F1F',
    bullets: [
      'AI Twin Pipeline: manifest status, HeyGen summon, and links to MANIFEST / STUDIO.',
      'Dimension Nodes: enable or hide each Command Hub menu entry.',
      'COINS node respects creator economy visibility rules.',
      'Security Manifest: Biometric Sovereign Gate for app unlock.',
      'OTA Gate and Owner Hub entries follow role and version gates.',
    ],
  },
  owner: {
    tabId: 'owner',
    title: 'MASTER ARCHITECT',
    subtitle: 'GOD PROTOCOLS',
    desc: 'System-wide control for owners: telemetry, broadcasts, and overrides.',
    icon: 'shield-checkmark',
    colors: ['rgba(255,0,0,0.9)', 'rgba(255,0,0,0.1)'],
    borderColor: '#FF0000',
    iconColor: '#FF0000',
    bullets: [
      'Live telemetry: active nodes, latency, and circulating TC wealth.',
      'Ghost Mode, Force Admin Badge, and Global Maintenance Lockdown.',
      'Global Broadcast: deploy a system message to all devices.',
      'Global Vibe Takeover: force platform-wide accent hex or reset.',
      'VIP subscription override and pending track moderation tools.',
    ],
  },
};

export const getTutorialForTab = (tab) => {
  if (!tab || tab === 'tutorial') return null;
  return COMMAND_CENTER_TUTORIALS[tab] ?? null;
};

export const getOnboardingTutorials = (options = {}) => {
  const { includeOwner = false } = options;
  const ids = includeOwner
    ? [...ONBOARDING_TAB_IDS, 'owner']
    : ONBOARDING_TAB_IDS;
  return ids.map((id) => COMMAND_CENTER_TUTORIALS[id]).filter(Boolean);
};
