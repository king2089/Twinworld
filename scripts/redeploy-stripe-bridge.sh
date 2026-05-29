#!/usr/bin/env bash
# Redeploy Stripe web bridge + edge function
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WEB="$ROOT/web"

echo "==> Twin World: Stripe bridge redeploy"
echo ""

echo "1/2  Vercel (twinmobile.tech web + universal links)"
cd "$WEB"
if command -v vercel >/dev/null 2>&1; then
  vercel --prod --yes
else
  npx --yes vercel@latest --prod --yes
fi
echo "    Vercel production deploy finished."
echo ""

echo "2/5  Supabase: stripe-get-connect-link"
cd "$ROOT"
supabase functions deploy stripe-get-connect-link

echo "3/5  Supabase: execute-creator-payout"
supabase functions deploy execute-creator-payout

echo "4/5  Supabase: stripe-onboarding-webhook (payout + account events)"
supabase functions deploy stripe-onboarding-webhook --no-verify-jwt
echo "    Set secrets: STRIPE_ONBOARDING_WEBHOOK_SECRET = live whsec_ from Stripe Dashboard → this endpoint"

echo "5/6  Supabase: stripe-sync-connect-status (optional)"
supabase functions deploy stripe-sync-connect-status

echo "6/6  Supabase: create-coin-purchase-intent (Twin Coin recharge)"
supabase functions deploy create-coin-purchase-intent
echo "    Edge function deploys finished."
echo ""
echo "Also run SQL migration 20260521000005_stripe_payout_execution.sql in Supabase SQL Editor."
echo "Stripe Dashboard → Webhooks: enable payout.paid, payout.failed, payout.canceled, payout.updated"
echo ""

echo "Done. Verify:"
echo "  - https://twinmobile.tech/.well-known/apple-app-site-association"
echo "  - https://twinmobile.tech/stripe/return (should flash then open app)"
echo "  - Stripe Dashboard redirect URLs include /stripe/return and /stripe/reauth"
