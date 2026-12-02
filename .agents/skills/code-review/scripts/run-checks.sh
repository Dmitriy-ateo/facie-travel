#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
cd "$ROOT_DIR"

echo "=== [1/4] ESLint Check ==="
npm run lint

echo ""
echo "=== [2/4] TypeScript Type Check ==="
npm run typecheck

echo ""
echo "=== [3/4] Unit Tests (Vitest) ==="
npm run test

echo ""
echo "=== [4/4] Facie Static Privacy & Safety Heuristics ==="
FAILED=0

# 1. Disallow dangerouslySetInnerHTML in src/
if grep -rn "dangerouslySetInnerHTML" src/ >/dev/null 2>&1; then
  echo "[FAIL] dangerouslySetInnerHTML found in src/:"
  grep -rn "dangerouslySetInnerHTML" src/
  FAILED=1
else
  echo "[PASS] No dangerouslySetInnerHTML in src/"
fi

# 2. Ensure budgetMaxPrivate is never rendered in public overview/bookings/transport/schedule tabs
if grep -rn "budgetMaxPrivate" src/app/\(dashboard\)/dashboard/rooms/\[slug\]/page.tsx src/app/\(dashboard\)/dashboard/rooms/\[slug\]/bookings/ src/app/\(dashboard\)/dashboard/rooms/\[slug\]/transport/ src/app/\(dashboard\)/dashboard/rooms/\[slug\]/schedule/ >/dev/null 2>&1; then
  echo "[FAIL] budgetMaxPrivate referenced in non-private room tab!"
  FAILED=1
else
  echo "[PASS] budgetMaxPrivate isolated from public room tabs"
fi

# 3. Warn on oversized React/TS source files (>350 lines — SRP review signal)
echo "--- Large files (>350 lines, SRP candidates) ---"
LARGE_FILES=$(find src convex -type f \( -name "*.ts" -o -name "*.tsx" \) -exec wc -l {} + | awk '$1 > 350 && $2 != "total" { printf "  %4d lines  %s\n", $1, $2 }')
if [ -n "$LARGE_FILES" ]; then
  echo "$LARGE_FILES"
else
  echo "  None"
fi

if [ "$FAILED" -ne 0 ]; then
  echo ""
  echo "Static safety checks FAILED."
  exit 1
fi

echo ""
echo "All automated review gates passed!"
