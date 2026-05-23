#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -z "${OPENAI_API_KEY:-}" ]]; then
  echo "OPENAI_API_KEY must be set (same key as twin-ai-chat)."
  exit 1
fi

supabase secrets set OPENAI_API_KEY="$OPENAI_API_KEY"
supabase secrets set SORA_PREVIEW_ENABLED=true
supabase functions deploy sora-generate-video --project-ref ucfzkreczbzfqvjnelwk --use-api

echo "Sora preview enabled. Training with photos will queue Sora + Runway + HeyGen."
