#!/usr/bin/env bash
# Configure iOS push (Firebase) for EAS TestFlight builds.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PLIST="$ROOT/GoogleService-Info.plist"
EXAMPLE="$ROOT/GoogleService-Info.plist.example"

echo "==> Twin World: iOS Firebase (GoogleService-Info.plist)"
echo ""

if [[ ! -f "$PLIST" ]]; then
  echo "Missing: $PLIST"
  echo ""
  echo "1. Firebase Console → project twin-world → Add app → iOS"
  echo "   Bundle ID: com.music.twinwinworld.app"
  echo "2. Download GoogleService-Info.plist → save to repo root:"
  echo "   $PLIST"
  echo "3. Re-run this script."
  echo ""
  echo "Template: $EXAMPLE"
  exit 1
fi

if ! command -v eas >/dev/null 2>&1; then
  echo "Install EAS CLI: npm i -g eas-cli"
  exit 1
fi

echo "Uploading plist as EAS environment file (preview + staging + production)..."
for ENV in preview staging production; do
  eas env:create \
    --environment "$ENV" \
    --name GOOGLE_SERVICES_INFOPLIST \
    --type file \
    --value "$PLIST" \
    --visibility secret \
    --force \
    --non-interactive 2>/dev/null || \
  eas secret:create \
    --scope project \
    --name GOOGLE_SERVICES_INFOPLIST \
    --type file \
    --value "$PLIST" \
    --force \
    --non-interactive 2>/dev/null || true
done

echo ""
echo "Done. app.config.js reads GOOGLE_SERVICES_INFOPLIST during EAS build."
echo "Local dev: keep $PLIST at repo root (gitignored)."
