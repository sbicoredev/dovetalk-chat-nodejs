#!/usr/bin/env bash
# One command for the load test: provisions fixture users, then runs the socket fan-out test in
# --strict mode (fails on lost or duplicated messages), then the k6 REST scenario if k6 is installed.
# Needs a running stack (see docs/scaling.md). Aim it with environment variables:
#
#   BASE_URL=http://localhost:8080  PAIRS=50  DURATION=20  RATE=0.1  pnpm test:load
#   TARGETS=http://localhost:3101,http://localhost:3102   # optional: go straight to replicas
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
base_url="${BASE_URL:-http://localhost:8080}"
pairs="${PAIRS:-50}"
duration="${DURATION:-20}"
rate="${RATE:-0.1}"
fixture="${FIXTURE:-$here/fixture.json}"

if ! curl -fsS "$base_url/health/live" >/dev/null 2>&1 && ! curl -fsS "$base_url" >/dev/null 2>&1; then
  echo "No server answering at $base_url. Start the scale stack first (docs/scaling.md) or set BASE_URL." >&2
  exit 2
fi

cd "$here"
node src/provision.ts --base-url "$base_url" --pairs "$pairs" --out "$fixture"
if [ -n "${TARGETS:-}" ]; then
  node --expose-gc scenarios/ws-fanout.ts --strict --fixture "$fixture" --pairs "$pairs" --targets "$TARGETS" --duration "$duration" --rate "$rate"
else
  node --expose-gc scenarios/ws-fanout.ts --strict --fixture "$fixture" --pairs "$pairs" --base-url "$base_url" --duration "$duration" --rate "$rate"
fi
if command -v k6 >/dev/null 2>&1; then
  k6 run -e BASE_URL="$base_url" -e FIXTURE="$fixture" scenarios/rest.js
else
  echo "k6 not installed: skipped the REST scenario." >&2
fi
