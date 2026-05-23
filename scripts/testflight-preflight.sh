#!/usr/bin/env bash
# Pre-TestFlight checklist: migrations, coin purchase function, Stripe, Firebase hint.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "==> Twin World TestFlight preflight"
echo ""

echo "1/4  Supabase migrations (linked project)"
supabase db push

echo ""
echo "2/4  Edge function: create-coin-purchase-intent"
supabase functions deploy create-coin-purchase-intent

echo ""
echo "3/4  Stripe secrets on Supabase"
if supabase secrets list 2>/dev/null | grep -q STRIPE_SECRET_KEY; then
  echo "    STRIPE_SECRET_KEY: present"
else
  echo "    WARN: STRIPE_SECRET_KEY missing — set in Supabase Dashboard → Edge Functions → Secrets"
  exit 1
fi

echo ""
echo "4/4  iOS Firebase plist"
if [[ -f "$ROOT/GoogleService-Info.plist" ]]; then
  echo "    GoogleService-Info.plist: found (run scripts/setup-ios-firebase-eas.sh for EAS)"
else
  echo "    WARN: GoogleService-Info.plist missing — push notifications may fail on iOS"
  echo "    See GoogleService-Info.plist.example and scripts/setup-ios-firebase-eas.sh"
fi

echo ""
echo "OTA: beta testers use staging branch; 2.9.9-beta is non-mandatory."
echo "Live: enable sentient_ui_beta on profile for TestFlight live access."
echo ""
echo "Build:"
echo "  git status   # commit clean tree first"
echo "  eas build --profile staging --platform ios"
echo ""
