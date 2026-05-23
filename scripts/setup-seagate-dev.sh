#!/usr/bin/env bash
# Offload heavy iOS/React Native caches to Seagate (1TB external).
# Run from anywhere: bash scripts/setup-seagate-dev.sh
#
# Prereq: Seagate mounted at /Volumes/Seagate (ExFAT is OK for caches;
# for moving the whole repo, APFS is faster — see README comments below).

set -euo pipefail

SEAGATE="/Volumes/Seagate"
BASE="${SEAGATE}/TwinWorldDev"
DERIVED_SRC="${HOME}/Library/Developer/Xcode/DerivedData"
DERIVED_DST="${BASE}/Xcode/DerivedData"
PODS_CACHE="${HOME}/Library/Caches/CocoaPods"
PODS_DST="${BASE}/caches/cocoapods"

if [[ ! -d "$SEAGATE" ]]; then
  echo "ERROR: Seagate not found. Plug in the drive and wait for /Volumes/Seagate"
  exit 1
fi

mkdir -p "$BASE"/{Xcode/DerivedData,caches/{npm,cocoapods},archives,simulator-export}

echo "== Twin World dev offload → $BASE"
df -h "$SEAGATE" | tail -1

free_derivedata() {
  if [[ -L "$DERIVED_SRC" ]]; then
    echo "DerivedData already symlinked: $(readlink "$DERIVED_SRC")"
    return
  fi
  mkdir -p "$DERIVED_DST"
  if [[ -d "$DERIVED_SRC" ]]; then
    echo "Freeing internal DerivedData (delete + symlink; Xcode will rebuild on Seagate)..."
    rm -rf "$DERIVED_SRC"
  fi
  ln -sfn "$DERIVED_DST" "$DERIVED_SRC"
  echo "OK: DerivedData → $DERIVED_DST"
}

free_cocoapods() {
  if [[ -L "$PODS_CACHE" ]]; then
    echo "CocoaPods cache already symlinked"
    return
  fi
  mkdir -p "$PODS_DST"
  if [[ -d "$PODS_CACHE" ]]; then
    echo "Freeing internal CocoaPods cache..."
    rm -rf "$PODS_CACHE"
  fi
  ln -sfn "$PODS_DST" "$PODS_CACHE"
  echo "OK: CocoaPods cache → $PODS_DST"
}

trim_simulators() {
  echo "Removing unavailable simulators..."
  xcrun simctl delete unavailable 2>/dev/null || true
  echo "Simulator devices still on internal disk. Biggest space win:"
  echo "  Xcode → Settings → Platforms → delete old iOS versions"
  echo "  Or: du -sh ~/Library/Developer/CoreSimulator/Devices/* | sort -hr | head"
}

free_internal_caches() {
  local proj="${1:-$HOME/Desktop/twinworld}"
  if [[ -d "$proj/ios/build" ]]; then
    rm -rf "$proj/ios/build"
    echo "Removed $proj/ios/build"
  fi
  if [[ -f "$proj/.expo/xcodebuild.log" ]]; then
    rm -f "$proj/.expo/xcodebuild.log"
    echo "Removed xcodebuild.log"
  fi
}

case "${1:-all}" in
  derivedata) free_derivedata ;;
  cocoapods)  free_cocoapods ;;
  simulators) trim_simulators ;;
  project)    free_internal_caches "${2:-$HOME/Desktop/twinworld}" ;;
  all)
    free_derivedata
    free_cocoapods
    trim_simulators
    free_internal_caches "${2:-$HOME/Desktop/twinworld}"
    ;;
  *)
    echo "Usage: $0 [all|derivedata|cocoapods|simulators|project] [project-path]"
    exit 1
    ;;
esac

echo ""
echo "Done. Check free space on internal disk:"
df -h /System/Volumes/Data | tail -1
echo ""
echo "Optional — move full repo to Seagate (ExFAT = slower npm/ios builds):"
echo "  rsync -a --progress ~/Desktop/twinworld/ $BASE/twinworld/"
echo "  Then open $BASE/twinworld in Cursor"
echo ""
echo "Best for daily dev: reformat Seagate as APFS (Mac only), keep repo on internal SSD."
echo "Biggest internal win left: ~/Library/Developer/CoreSimulator (~13GB) — trim in Xcode → Settings → Platforms."
