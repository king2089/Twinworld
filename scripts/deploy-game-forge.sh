#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROJECT_REF="${SUPABASE_PROJECT_REF:-ucfzkreczbzfqvjnelwk}"

if [[ -z "${OPENAI_API_KEY:-}" ]]; then
  echo "OPENAI_API_KEY must be set on the project (or export it before running)."
fi

supabase functions deploy game-forge-compile \
  --project-ref "$PROJECT_REF" \
  --use-api

echo "Game Forge compile (gpt-5.5 Responses + high reasoning) deployed."
