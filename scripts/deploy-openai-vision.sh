#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -z "${OPENAI_API_KEY:-}" ]]; then
  echo "export OPENAI_API_KEY='sk-...' && ./scripts/deploy-openai-vision.sh"
  exit 1
fi

supabase secrets set OPENAI_API_KEY="$OPENAI_API_KEY"
supabase functions deploy twin-ai-chat
supabase functions deploy analyze-training-image

echo "OpenAI Responses vision ready."
