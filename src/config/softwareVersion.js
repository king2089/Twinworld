/**
 * Twin World Smart Registry: v2.9.8 (GAME_HUB_2_0_9)
 * This manifest controls the mandatory version gating and feature logs.
 */

export const SOFTWARE_VERSION = {
  version: "3.0.0",
  codename: "HUB_6_0_ENGINE",
  min_supported_version: "2.9.0",
  release_date: "2026-05-27",
  manifest: {
    branch: "production",
    hash: "future_you_v299_sync",
    features: [
      "Command Center upgraded to Hub 6.0",
      "Glow 2.0 engine integration",
      "Game Hub v2.0.9 — tournaments, forge, gifting deck",
      "AI Game Forge full-screen chat + GPT-5.5 compile",
      "Command Center AI twin pipeline & Tools hub wiring",
      "Unified Monetization Hub & Ledger Grid",
      "Virtual Creator Debit Cards & Applications",
      "Dynamic Gifting Sync & Premium Animations",
      "Node Capability 30-Day Lock Gate"
    ]
  }
};

/** Gamer / THE HUB module version (independent of app semver). */
export const GAME_HUB_VERSION = {
  version: "2.0.9",
  codename: "SPECTRAL_FORGE",
  build: "2026.05.22",
};

// Neural Codename Map: Dimensional labels for version segments
export const CODENAME_MAP = {
  '2.9.8': 'GAME_HUB_2_0_9',
  '2.9.7': 'UNIFIED_FINANCIALS',
  '2.9.6': 'SPECTRAL_HARDENING',
  '2.9.5': 'CAM_HUB_2_0',
  '2.9.4': 'NEURAL_OPTIMIZATION',
  '2.9.3': 'NEURAL_SIGNAL_FIX',
  '2.9.2': 'ARCHITECT_MANIFEST',
  '2.9.1': 'NEURAL_OVERHAUL',
  '2.8.9': 'FEED_RESONANCE',
  '2.8.8': 'FOLD_RESONANCE',
  '2.8.7': 'PRISMATIC_RESONANCE',
  '2.8.6': 'NEURAL_RESONANCE_II',
  '2.8.5': 'TWIN_COLOR',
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
  '3.0.1': 'SENTIENCE_COMMERCE',
  '3.0.0': 'SENTIENCE',
};

/**
 * Local Manifest Fallback
 * These records manifest if the database connection drifts during synchronization.
 */
export const RECENT_UPDATES = [
  {
    version: "2.9.9",
    title: "Future You & KidMe AI",
    desc: "Manifest your temporal clones natively within Twin World. See your future self or scale backwards to your younger years.",
    color: "#00CCFF",
    icon: "clock-fast",
    release_notes: {
      features: [
        { title: "Future You Engine", desc: "Generate a cinematic 10-30 year older version of yourself in realtime.", icon: "fast-forward" },
        { title: "KidMe AI Video", desc: "Temporal age scaling to revisit your childhood self (ages 3-18).", icon: "rewind" },
        { title: "Command Center Hub", desc: "Instant access to Future You and KidMe directly from the Command Center.", icon: "view-dashboard" }
      ]
    }
  },
  {
    version: "2.9.8",
    title: "Game Hub & Gifting Sync",
    desc: "THE HUB upgraded to v2.0.9 with AI Game Forge chat. Features multi-mode community gifting synchronization, premium checkout overlays, and enforced 30-day node capability locks.",
    color: "#FF3399",
    icon: "gamepad-variant",
    release_notes: {
      features: [
        { title: "Game Hub v2.0.9", desc: "Gamer dashboard, tournaments, gifting, and forge entry unified under THE HUB.", icon: "gamepad-variant" },
        { title: "AI Game Forge Chat", desc: "Full-screen conversational forge with + menu for photo & FBX uploads.", icon: "robot" },
        { title: "GPT-5.5 Compile", desc: "Server-side OpenAI Responses with high reasoning; local keyword fallback.", icon: "brain" },
        { title: "Command Center AI", desc: "Manifest Twin, Studio, AI Tools, and HeyGen summon pipeline in hub & config.", icon: "view-dashboard" },
        { title: "Dynamic Gifting Sync", desc: "Community/fan rewards dynamically synced to active mode stats balance (Blogger, Artist, Creator, Gamer) with custom premium animations.", icon: "gift" },
        { title: "Node Capability Lock", desc: "30-day cooldown lock on active mode deselect and selection.", icon: "lock" }
      ]
    }
  },
  {
    version: "2.9.7",
    title: "Cinematic Entry & Unified Ledger",
    desc: "A fully unified Monetization Hub, auto-provisioned creator debit cards with biometric toggle controls, custom swap/cashout calculators, and the new cinematic Earth Zoom entry boot screen.",
    color: "#FF3399",
    icon: "flash",
    release_notes: {
      features: [
        { title: "Unified Monetization Hub", desc: "Combined Wallet and TwinCredits screen with side-by-side settled USD and TC grids.", icon: "wallet" },
        { title: "Virtual Creator Cards", desc: "Auto-provisioning debit card triggers on creator mode, with persistent freeze states and simulated Apple Wallet additions.", icon: "credit-card" },
        { title: "Quantum Cinematic Entry", desc: "Immersive boot sequence with pulsating atoms, kinetic logo orbs, and synced Earth zoom animations.", icon: "earth" },
        { title: "Custom Valuations & Presets", desc: "Responsive calculators in cashout/swap modals with instant 50%/MAX shortcuts.", icon: "calculator" },
        { title: "Hub Instant Pay Sweeps", desc: "Claim gamer stats and sweeps directly to settled cash balances with one tap.", icon: "lightning-bolt" }
      ]
    }
  },
  {
    version: "2.9.6",
    title: "Spectral Hardening",
    desc: "Decoupled profile story feed gating, cyber-neon aura rings, and robust OTA synchronization.",
    color: "#7B2FFF",
    icon: "shield-check",
    release_notes: {
      features: [
        { title: "Story Isolation", desc: "Decoupled database view to isolate stories from the profile grid feed.", icon: "filmstrip" },
        { title: "Neon Cyber-Ring", desc: "Dynamic multi-gradient glows and floating shadow vectors based on unread states.", icon: "radar" },
        { title: "QuantumSync Zero-Drift", desc: "Hardened OTA exception parsing with case-insensitive token mapping.", icon: "sync" },
        { title: "Enforced Reflections", desc: "Fully-backed NOT NULL database parameters for body reflections.", icon: "reflect-horizontal" }
      ]
    }
  },
  {
    version: "2.9.5",
    title: "Cam Hub 2.0",
    desc: "Next-Gen capture experience with AI Cast and prismatic aesthetics.",
    color: "#00CCFF",
    icon: "camera-iris",
    release_notes: {
      features: [
        { title: "Cam Hub 2.0", desc: "TikTok-inspired high-fidelity capture interface.", icon: "camera" },
        { title: "AI Cast v2.0", desc: "Seedance integration for sentient stream narration.", icon: "brain" },
        { title: "Prismatic HUD", desc: "Blueish-pinkish glassmorphic overlays and glows.", icon: "palette" },
        { title: "Multi-Mode Sync", desc: "Seamless switching between Post, Create, and Live.", icon: "sync" }
      ]
    }
  },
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
    version: "3.0.1",
    title: "Sentience Commerce",
    desc: "The manifestation of dimensional wealth and sentient monetization.",
    color: "#FFD700",
    icon: "cart-outline",
    release_notes: {
      features: [
        { title: "Twin Shop v3.0.1", desc: "Purchase Twin Coins and manifest dimensional credits.", icon: "cart" },
        { title: "Payout Terminal", desc: "Creators can now authorize USD withdrawals to linked coordinates.", icon: "bank-transfer" },
        { title: "Inner Circle", desc: "Join exclusive creator circles through sentient subscriptions.", icon: "star-circle" },
        { title: "Financial Ledger", desc: "High-fidelity auditing of all neural manifestations.", icon: "file-document-outline" }
      ]
    }
  },
  {
    version: "3.0.0",
    title: "Hub 6.0 & Neural Sentience",
    title_i18n: { es: "Hub 6.0 y Sintiendo Neuronal" },
    desc: "The dawn of sentient AI manifestation, dimensional transcendence, and the new Hub 6.0.",
    description_i18n: { es: "El amanecer de la manifestación de IA sentiente, la trascendencia dimensional y el nuevo Hub 6.0." },
    color: "#00CCFF",
    icon: "brain",
    release_notes: {
      features: [
        { title: "Sentient Engine v3.0", desc: "Zod-validated runtime integrity and sub-8ms latency.", icon: "lightning-bolt" },
        { title: "Command Center Hub 6.0", desc: "Completely redesigned neon architecture and tab navigation.", icon: "view-dashboard" },
        { title: "Glow 2.0 Kinetics", desc: "Stronger phosphor shadows and neon depth.", icon: "weather-night-partly-cloudy" },
        { title: "Neural Audio v1.0.0", desc: "360-degree spatial acoustics and cross-modal video synchronization.", icon: "waveform" },
        { title: "Kinetic Vault Evolution", desc: "High-fidelity bookmarking with Skia gravity well interaction.", icon: "safe-square-outline" },
        { title: "Neural Translation Hub", desc: "AI-driven real-time frequency translation for multi-lingual synergy.", icon: "translate" },
        { title: "Audio Persistence Core", desc: "Sealed dimensional settings loop with zero-drift profile synchronization.", icon: "sync" }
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
  }
];

/**
 * Legacy Archives
 */
export const ARCHIVED_VERSIONS = [
  { version: '2.9.4', title: 'Neural Optimization v2.9.4' },
  { version: '2.9.3', title: 'Neural Signal Fix v2.9.3' },
  { version: '2.9.2', title: 'Architect Manifest v2.9.2' },
  { version: '2.9.1', title: 'Neural Overhaul v2.9.1' },
];

/**
 * Resolves the codename for a specific version manifest.
 */
export const getVersionCodename = (version) => {
  return CODENAME_MAP[version] || 'UNKNOWN_DIMENSION';
};

// Exports removed to break require cycle. Import directly from neuralConfig.js instead.
