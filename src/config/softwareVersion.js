/**
 * Twin World Smart Registry: v2.9.4 (NEURAL_OPTIMIZATION)
 * This manifest controls the mandatory version gating and feature logs.
 */

export const SOFTWARE_VERSION = {
  version: "2.9.4",
  codename: "NEURAL_OPTIMIZATION",
  min_supported_version: "2.6.0",
  release_date: "2026-05-13",
  manifest: {
    branch: "production",
    hash: "architect_v294_performance",
    features: [
      "Zero-Drift Media Caching",
      "Native expo-audio Migration",
      "Sub-100ms Interaction Latency",
      "Hardened Recording Handshake"
    ]
  }
};

// Neural Codename Map: Dimensional labels for version segments
export const CODENAME_MAP = {
  '2.9.4': 'NEURAL_OPTIMIZATION',
  '2.9.3': 'NEURAL_SIGNAL_FIX',
  '2.9.2': 'ARCHITECT_MANIFEST',
  '2.9.1': 'NEURAL_OVERHAUL',
  '2.8.9': 'FEED_RESONANCE',
  '2.8.8': 'FOLD_RESONANCE',
  '2.8.7': 'PRISMATIC_RESONANCE',
  '2.8.6': 'NEURAL_RESONANCE_II',
  '2.8.4': 'TWIN_COLOR',
  '2.8.3': 'NEURAL_RESONANCE',
  '2.8.2': 'THE_NEURAL_EXCHANGE',
  '2.8.1': 'THE_NEURAL_EXCHANGE',
  '2.7.9': 'NEURAL_CONFIG_2_2_0',
  '2.7.8': 'NEURAL_ENGINE_SYNC',
  '2.7.7': 'NEURAL_PATCH_SYNC',
  '2.7.6': 'NEURAL_PERCEPTION',
  '2.7.5': 'NEURAL_SYNCHRONICITY',
  '2.7.4': 'NEURAL_REFLEX',
  '2.7.3': 'NEURAL_INTEGRITY',
  '2.7.2': 'NEURAL_HARMONY',
  '2.7.1': 'NEURAL_STABILIZATION',
  '2.7.0': 'NEURAL_EVOLUTION',
  '1.0.0': 'STABILITY_GOLD',
  '3.2.0': 'NEXT_GEN',
  '2.6.9': 'SENTIENT_COMMAND',
  '2.6.8': 'NEURAL_COMMAND',
  '2.6.7': 'NEURAL_STABILITY',
  '2.6.6': 'NEURAL_PARITY_PRO',
  '2.6.5': 'NEURAL_PARITY',
  '2.6.4': 'QUANTUM_SYNC',
  '2.6.3': 'HOLOGRAM_CORE',
  '2.6.2': 'NEURAL_QUALITY',
  '2.6.0': 'FOUNDATION_PULSE',
};

/**
 * Local Manifest Fallback
 * These records manifest if the database connection drifts during synchronization.
 */
export const RECENT_UPDATES = [
  {
    version: "2.9.4",
    title: "Neural Optimization",
    desc: "Zero-drift performance and sub-100ms interaction latency.",
    color: "#FF3399",
    icon: "speedometer",
    release_notes: {
      features: [
        { title: "Zero-Drift Caching", desc: "Persistent media prefetching for instantaneous feed playback.", icon: "cached" },
        { title: "Audio Engine Parity", desc: "Full migration to expo-audio for native SDK 54 compatibility.", icon: "waveform" },
        { title: "Hardware Stabilization", desc: "Hardened recording handshake with 800ms stabilization delay.", icon: "video-stabilization" },
        { title: "Zustand Persistence", desc: "Optimized state recovery for lightning-fast cold boots.", icon: "brain" }
      ]
    }
  },
  {
    version: "2.9.3",
    title: "Neural Signal Fix",
    desc: "Hardened Signaling & Discovery Restoration.",
    color: "#00CCFF",
    icon: "shield-sync",
    release_notes: {
      features: [
        { title: "Dual-Channel Signaling", desc: "Redundant Push + Realtime handshake for zero-failure calls.", icon: "phone-lock" },
        { title: "Discovery Restoration", desc: "Resolved function permissions for the Neural Feed.", icon: "refresh" },
        { title: "Command Center Polish", desc: "Optimized Android pull-up performance and node kinetics.", icon: "gauge-full" }
      ]
    }
  },
  {
    version: "2.9.2",
    title: "Architect Manifest",
    desc: "Sentient Monetization, Activity Heatmaps, and Wealth Oracle.",
    color: "#7B2FFF",
    icon: "brain",
    release_notes: {
      features: [
        { title: "Monetization Hub v2.9.2", desc: "Real-time revenue telemetry and AI financial auditing.", icon: "bank-transfer" },
        { title: "Neural Activity Map", desc: "Kinetic heatmap of transaction synergy and engagement.", icon: "grid-large" },
        { title: "Wealth Oracle AI", desc: "Sentient financial advice integrated into the Wallet node.", icon: "crystal-ball" },
        { title: "Registry Parity", desc: "Hardened analytics permissions and native Firebase sync.", icon: "shield-check" }
      ]
    }
  },
  {
    version: "2.9.1",
    title: "Neural Overhaul",
    desc: "Premium Blue/Pink UI and Messaging Hardening.",
    color: "#FF3399",
    icon: "molecule",
    release_notes: {
      features: [
        { title: "Neural Identity Core", desc: "High-fidelity Blueish Pinkish overhaul of Profile & Inbox.", icon: "palette" },
        { title: "Messaging Hardening", desc: "Resolved RLS signaling and schema drift for instant sync.", icon: "sync" },
        { title: "Android Native Sync", desc: "Fixed Firebase initialization and package identity mismatch.", icon: "shield-check" },
        { title: "NeuralShield v2.9.1", desc: "Updated AI trust patterns for zero-drift security.", icon: "brain" }
      ]
    }
  },
  {
    version: "2.8.9",
    title: "Feed Resonance",
    desc: "Cinematic letterbox and overlay alignment.",
    color: "#00CCFF",
    icon: "monitor-screenshot",
    release_notes: {
      features: [
        { title: "No-Crop Feed", desc: "Enforced cinematic letterboxing for landscape videos.", icon: "crop-free" },
        { title: "TikTok Parity", desc: "Visual alignment with global feed standards.", icon: "check-circle" },
        { title: "Overlay Fix", desc: "Minimalist interaction pillar for clearer visibility.", icon: "layers-outline" }
      ]
    }
  },
  {
    version: "2.8.8",
    title: "Fold Resonance",
    desc: "Android Foldable and Auto-Scroll manifest.",
    color: "#FF3399",
    icon: "cellphone-link",
    release_notes: {
      features: [
        { title: "Foldable Feed", desc: "TikTok-style full screen for Android.", icon: "monitor-screenshot" },
        { title: "Neural Auto-Scroll", desc: "Intelligent feed advancement.", icon: "auto-fix" },
        { title: "Android Stabilization", desc: "OOM and ReferenceError purge.", icon: "shield-check" }
      ]
    }
  },
  {
    version: '2.8.7',
    title: 'Prismatic Resonance v2.8.7',
    desc: 'Holographic Music Picker Redesign & Sentient Discovery.',
    icon: 'creation',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Prismatic Redesign', desc: 'Holographic glassmorphism for the ultimate musical discovery.', icon: 'palette' },
        { title: 'Sentient Discovery', desc: 'AI-driven track manifestation with kinetic aura effects.', icon: 'brain' },
        { title: 'Neural Audio v3', desc: 'Ultra-low latency transmission across all catalogs.', icon: 'waveform' }
      ]
    }
  },
  {
    version: '2.8.6',
    title: 'Neural Resonance II v2.8.6',
    desc: 'Apple Music Integration & Prismatic Design Rollout.',
    icon: 'music-note-plus',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Apple Music', desc: 'Full catalog discovery and high-fidelity neural playback link.', icon: 'apple' },
        { title: 'Prismatic UI', desc: 'New pink and blue dimensional design language across music nodes.', icon: 'palette' },
        { title: 'Twin AI Sync', desc: 'Sentient music selection now linked with your neural profile.', icon: 'brain' }
      ]
    }
  },
  {
    version: '2.8.5',
    title: 'Twin Evolution v2.8.5',
    desc: 'Neural Identity Hardening & Sentient Payout Manifests.',
    icon: 'auto-fix',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Twin Evolution', desc: 'Siphoned all placeholders; absolute branding parity achieved.', icon: 'shield-star-outline' },
        { title: 'Sentient Payouts', desc: 'Real-time neural payout tracking and bank-sync manifestation.', icon: 'bank-transfer' },
        { title: 'Identity Integrity', desc: 'Hardened avatar RLS and biometric-gated identity sync.', icon: 'face-recognition' }
      ]
    }
  },
  {
    version: '2.8.4',
    title: 'Twin Color v2.8.4',
    desc: 'Neural Vibe personalization. Change your reality with Twin Colors.',
    icon: 'palette',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Twin Color', desc: 'Change your entire app and profile vibe in real-time.', icon: 'palette-outline' },
        { title: 'Neural Palette', desc: 'High-fidelity color manifestation in the system menu.', icon: 'color-helper' },
        { title: 'Identity Glow', desc: 'New color-persistent identity manifestations enabled.', icon: 'star-shooting-outline' }
      ]
    }
  },
  {
    version: '2.8.3',
    title: 'Neural Resonance v2.8.3',
    desc: 'Neural Identity & Sentient Audio manifestations. Feed evolution complete.',
    icon: 'music-note-pulse',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Neural Identity', desc: 'Integrated verification hex-icons and identity glow manifestations.', icon: 'shield-check' },
        { title: 'Sentient Audio', desc: 'Intelligent "Original Sound" logic with kinetic frequency visualizers.', icon: 'waveform' },
        { title: 'Feed v2.8.3', desc: 'Premium kinetic feedback and ambient glow for an immersive experience.', icon: 'lightning-bolt' }
      ]
    }
  },
  {
    version: '2.8.2',
    title: 'The Neural Exchange v2.8.2',
    desc: 'Neural Stability Hotfix & Dimension Sync Optimization.',
    icon: 'wrench',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Stability Hotfix', desc: 'Resolved minor dimensional drift in the Command Center.', icon: 'shield-check' },
        { title: 'Dimension Sync', desc: 'Optimized reality transitions for 4GB+ RAM devices.', icon: 'sync' }
      ]
    }
  },
  {
    version: '2.8.1',
    title: 'The Neural Exchange v2.8.1',
    desc: 'Clover 2.0, Dimension Branching, and Neural Shield v1.0.',
    icon: 'molecule',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Clover 2.0', desc: 'Sentient Neural Wallet with biometric gating.', icon: 'wallet-outline' },
        { title: 'Dimension Branching', desc: 'Switch between Production, Beta, and Canary.', icon: 'grid-large' },
        { title: 'Neural Shield v1.0', desc: 'AI-driven security & Sentinel dashboard.', icon: 'shield-lock' },
        { title: 'Hardware Baseline', desc: '4GB+ RAM required for Neural Parity.', icon: 'memory' },
        { title: 'Story AI', desc: 'Registered high-fidelity story gateway.', icon: 'auto-fix' }
      ]
    }
  },
  {
    version: '2.7.9',
    title: 'Neural Config v2.7.9',
    desc: 'Adaptive 120fps/60fps Performance & Inbox Evolution.',
    icon: 'speedometer',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Adaptive FPS', desc: '120fps for flagships; 60fps mode for efficiency.', icon: 'lightning-bolt' },
        { title: 'Neural UI v2', desc: 'Refined Command Center kinetics and aesthetics.', icon: 'palette-outline' },
        { title: 'Inbox Chat+', desc: 'Updated date-activity inbox with new chat start flow.', icon: 'chat-plus-outline' },
        { title: 'Stability Core', desc: 'Purged legacy sync paths to resolve registry drift.', icon: 'shield-check' }
      ]
    }
  },
  {
    version: '2.7.8',
    title: 'Neural Engine Sync v2.7.8',
    desc: 'Twin World Engine v1 & Next-Gen Loading Manifest.',
    icon: 'engine-outline',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Twin World Engine v1.0', desc: 'Integrated next-gen engine manifestation and high-fidelity loading.', icon: 'engine-outline' },
        { title: 'Next-Gen Loading UI', desc: 'Refined kinetic transitions for faster thinking and neural alignment.', icon: 'progress-clock' },
        { title: 'AI Neural Audit', desc: 'Optimized thinking protocol activation for sentient AI interaction.', icon: 'shield-sync' }
      ]
    }
  },
  {
    version: '2.7.7',
    title: 'Neural Patch Sync v2.7.7',
    desc: 'Critical Parity Stabilization & Kinetic Refinement.',
    icon: 'shield-lock',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Parity Lock', desc: 'Strict manifest verification for zero-drift.', icon: 'shield-lock' },
        { title: 'Kinetic Polish', desc: 'Refined dimensional transitions and haptics.', icon: 'flash' },
        { title: 'Sync Heartbeat', desc: 'Optimized registry audit heartbeat.', icon: 'heart-pulse' }
      ]
    }
  },
  {
    version: '2.7.6',
    title: 'Neural Perception v2.7.6',
    desc: 'Sentient AI Audit & Dimensional Drift Stabilization.',
    icon: 'brain',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Sentient AI Audit', desc: 'Brain iconography and sentient scanning UI manifested.', icon: 'brain' },
        { title: 'Dimensional Drift', desc: 'Semantic parity analysis for zero-drift deployments.', icon: 'molecule' },
        { title: 'Kinetic Flash', desc: 'Atmospheric dimensional transition sequences.', icon: 'lightning-bolt' }
      ]
    }
  },
  {
    version: '2.7.5',
    title: 'Neural Synchronicity v2.7.5',
    desc: 'Advanced SemVer Parity & Kinetic Stability.',
    icon: 'shield-sync',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Sync Hardening', desc: 'Resolved automated launch loops and session drift.', icon: 'shield-sync' },
        { title: 'Semantic Parity', desc: 'Advanced SemVer engine with suffix seniority support.', icon: 'barcode-scan' },
        { title: 'Kinetic Polish', desc: 'Refined rocket-spin animations and haptic handshakes.', icon: 'rocket-launch' }
      ]
    }
  },
  {
    version: '2.7.3',
    title: 'Neural Integrity v2.7.3',
    desc: 'Performance & Thermal Optimization. Resolved native startup and battery overheating.',
    icon: 'lightning-bolt',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Performance Pulse', desc: 'Optimized orbital menu kinetics and render threading.', icon: 'flash' },
        { title: 'Thermal Management', desc: 'Resolved background animation loops to prevent overheating.', icon: 'thermometer' },
        { title: 'Native Stability', desc: 'Hardened startup sequence and profile sync integrity.', icon: 'shield-check' }
      ]
    }
  },
  {
    version: '2.7.2',
    title: 'Neural Harmony v2.7.2',
    desc: 'Sovereign Sync Manifest. Native-Registry parity established.',
    icon: 'rocket-launch',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Neural Harmony', desc: 'Full native siphoning and background manifestation.', icon: 'sync' },
        { title: 'Sovereign Sync', desc: 'Eliminated manifest drift for SDK 54 parity.', icon: 'shield-check' },
        { title: 'High Fidelity', desc: 'Resolved UI reference errors and icon drifts.', icon: 'creation' }
      ]
    }
  },
  {
    version: '2.7.1',
    title: 'Neural Stabilization v2.7.1',
    desc: 'Core JSX Integrity & Identity Hub Graduation.',
    icon: 'shield-check',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Neural Core', desc: 'Structural JSX repair and gateway integrity.', icon: 'brain' },
        { title: 'Identity Hub', desc: 'Graduated Profile Hub to Next-Gen core.', icon: 'account-network' },
        { title: 'Dimensional Bridge', desc: 'Activated kinetic portal sequences.', icon: 'bridge' }
      ]
    }
  },
  {
    version: '2.7.0',
    title: 'Neural Evolution v2.7.0',
    desc: 'Neural Evolution Manifest. New Experience Engine enabled.',
    icon: 'lightning-bolt',
    mandatory: true,
    new_ui_enabled: true,
    release_notes: {
      features: [
        { title: 'Neural Evolution', desc: 'Next-gen UI and enhanced creative dimensions.', icon: 'auto-fix' },
        { title: 'Mandatory Parity', desc: 'Strict v2.7.0 enforcement for all nodes.', icon: 'shield-lock' },
        { title: 'Performance Pulse', desc: 'Optimized rendering and kinetic feedback.', icon: 'flash' }
      ]
    }
  },
  {
    version: '1.0.0',
    title: 'Twin World v1.0.0',
    desc: 'Production Baseline Gold. All core systems stabilized for official release.',
    icon: 'check-decagram',
    mandatory: true,
    release_notes: {
      features: [
        { title: 'Core Stability', desc: 'Resolved import drifts in the navigation engine.', icon: 'shield-check' },
        { title: 'Production Sync', desc: 'Official v1.0.0 manifest synchronization enabled.', icon: 'sync' },
        { title: 'Blogger Dashboard', desc: 'Fully integrated and resolved naming conflicts.', icon: 'view-dashboard' }
      ]
    }
  }
];

/**
 * Legacy Archives
 */
export const ARCHIVED_VERSIONS = [
  { version: '2.9.3', title: 'Neural Signal Fix v2.9.3' },
  { version: '2.9.2', title: 'Architect Manifest v2.9.2' },
  { version: '2.9.1', title: 'Neural Overhaul v2.9.1' },
  { version: '2.8.9', title: 'Feed Resonance v2.8.9' },
  { version: '2.6.0', title: 'Foundation Pulse v2.6.0' },
];

/**
 * Resolves the codename for a specific version manifest.
 */
export const getVersionCodename = (version) => {
  return CODENAME_MAP[version] || 'UNKNOWN_DIMENSION';
};
