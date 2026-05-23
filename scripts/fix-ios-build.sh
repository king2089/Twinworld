#!/bin/bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "→ Stopping stray Xcode builds (fixes 'database is locked')..."
pkill -9 xcodebuild 2>/dev/null || true
pkill -9 XCBBuildService 2>/dev/null || true
sleep 2

echo "→ Clearing DerivedData for TwinWorld..."
rm -rf ~/Library/Developer/Xcode/DerivedData/*TwinWorld* 2>/dev/null || true
rm -rf ~/Library/Developer/Xcode/DerivedData/*twinworld* 2>/dev/null || true

echo "→ Ensuring ios/.xcode.env has NODE_BINARY..."
if [ ! -f ios/.xcode.env ]; then
  echo "export NODE_BINARY=$(command -v node)" > ios/.xcode.env
fi

echo "→ Limiting parallel compile tasks (Xcode Pods bug workaround)..."
defaults write com.apple.dt.Xcode IDEBuildOperationMaxNumberOfConcurrentCompileTasks -integer 1

echo "→ CocoaPods + Xcode 26: pin project format (objectVersion 70 breaks pod install)..."
PBXPROJ="$ROOT/ios/TwinWorld.xcodeproj/project.pbxproj"
if grep -q 'objectVersion = 70;' "$PBXPROJ" 2>/dev/null; then
  sed -i '' 's/objectVersion = 70;/objectVersion = 56;/' "$PBXPROJ"
  echo "    Patched objectVersion 70 → 56 in project.pbxproj"
fi

echo "→ Reinstalling pods (applies Hermes script fix in Podfile post_install)..."
cd ios
export LANG=en_US.UTF-8
export LC_ALL=en_US.UTF-8
pod install

echo ""
echo "Done. Next:"
echo "  1. Quit Xcode if it is open"
echo "  2. npx expo run:ios   (or open ios/TwinWorld.xcworkspace and build)"
echo ""
echo "Metro (separate terminal):"
echo "  cd $ROOT && npm start"
