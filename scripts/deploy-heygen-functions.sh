#!/usr/bin/env bash
# Deploy HeyGen edge functions and set the server-side API key (rotate the exposed client key first).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -z "${HEYGEN_API_KEY:-}" ]]; then
  echo "Set HEYGEN_API_KEY in your shell, then re-run:"
  echo "  export HEYGEN_API_KEY='your-key'"
  echo "  ./scripts/deploy-heygen-functions.sh"
  exit 1
fi

echo "Setting HEYGEN_API_KEY secret..."
supabase secrets set HEYGEN_API_KEY="$HEYGEN_API_KEY"

echo "Deploying train-ai-self-avatar and heygen-liveavatar-token..."
supabase functions deploy train-ai-self-avatar --no-verify-jwt=false
supabase functions deploy heygen-liveavatar-token --no-verify-jwt=false

echo "Done. Rotate/revoke any API key that was previously embedded in the mobile bundle."
