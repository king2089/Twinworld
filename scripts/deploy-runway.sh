#!/usr/bin/env bash
# Store Runway API key in Supabase secrets and deploy runway-generate.
# Usage: export RUNWAY_API_KEY='key_...' && ./scripts/deploy-runway.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -z "${RUNWAY_API_KEY:-}" ]]; then
  echo "Export your Runway key first (from https://dev.runwayml.com):"
  echo "  export RUNWAY_API_KEY='key_...'"
  echo "  ./scripts/deploy-runway.sh"
  exit 1
fi

echo "Setting RUNWAY_API_KEY secret..."
supabase secrets set RUNWAY_API_KEY="$RUNWAY_API_KEY"

echo "Deploying runway-generate..."
supabase functions deploy runway-generate

echo "Done."
