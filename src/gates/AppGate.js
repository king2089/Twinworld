import React from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { AppTabs } from './AppNavigator'; 
import { SOFTWARE_VERSION } from '../config/softwareVersion';
import { compareVersions } from '../store/useAuthStore';
import { useQuantumSync } from '../updates/useQuantumSync';
import SoftwareUpdateScreen from '../updates/SoftwareUpdateScreen';
import NewScreen from '../v2/NewScreen';
// --- DIMENTIAL NAVIGATORS ---
const QuantumUpdateScreen = SoftwareUpdateScreen;
const LegacyNavigation = AppTabs;
const V2Navigator = NewScreen;
const V3Navigator = NewScreen; // Placeholder for v3

export default function AppGate() {
  const { profile } = useAuthStore();
  const {
    mustUpdate = false,
    newUIEnabled = false,
  } = useQuantumSync(profile) || {};

  const version = profile?.software_version || SOFTWARE_VERSION?.version || '0.0.0';

  // 1. FORCE UPDATE GATE
  if (mustUpdate) {
    return <QuantumUpdateScreen />;
  }

  // 2. DIMENSIONAL UI ROUTING
  if (compareVersions(version, "3.0.0") >= 0) {
     return <V3Navigator />;
  }

  if (newUIEnabled) {
     return <V2Navigator />;
  }

  return <LegacyNavigation />;
}
