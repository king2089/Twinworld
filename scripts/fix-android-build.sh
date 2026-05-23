#!/bin/bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "→ Stopping Gradle daemons..."
if [ -f android/gradlew ]; then
  (cd android && ./gradlew --stop) 2>/dev/null || true
fi

echo "→ Clearing Twin World Android build outputs..."
rm -rf android/app/.cxx android/app/build android/build android/.gradle

echo "→ Clearing Gradle caches (frees several GB; re-downloads on next build)..."
rm -rf "${HOME}/.gradle/caches" "${HOME}/.gradle/daemon"

echo "→ Optional: npm cache clean..."
npm cache clean --force 2>/dev/null || true

AVAIL="$(df -h /System/Volumes/Data 2>/dev/null | awk 'NR==2 {print $4}')"
echo ""
echo "Done. Free space on Data volume: ${AVAIL:-unknown}"
echo ""
echo "Next (build one ABI to use less disk during link):"
echo "  cd \"$ROOT\""
echo "  npx expo run:android -- -PreactNativeArchitectures=arm64-v8a"
echo ""
echo "If still low on space, manually remove large caches, e.g.:"
echo "  ~/Library/Caches/Waves Audio  (~6GB)"
echo "  Empty Trash, delete old simulators in Xcode → Settings → Platforms"
