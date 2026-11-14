#!/usr/bin/env bash
# ==============================================================================
# HIGGS Sovereign Web3 dApp — Pod Security Report Sync (sync-reports.sh)
# ==============================================================================
# Syncs generated SAST, V8 Coverage, Trivy/Grype, and Live Endpoint Security
# reports into /app/reports/ on all running higgs-dapp pods in namespace 'higgs'.
# Note: /reports/* is locked down (HTTP 403) at Nginx; reports are served only
# through the authenticated /api/admin/reports gateway endpoint.
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
REPORTS_DIR="$PROJECT_ROOT/reports"

if [[ ! -d "$REPORTS_DIR" ]]; then
  echo "No reports directory found at ${REPORTS_DIR}; nothing to sync."
  exit 0
fi

PODS="$(kubectl get pods -n higgs -l app=higgs-dapp --field-selector=status.phase=Running -o jsonpath='{.items[*].metadata.name}' 2>/dev/null || true)"
if [[ -z "$PODS" ]]; then
  echo "No running higgs-dapp pods found in namespace 'higgs'." >&2
  exit 1
fi

for POD in $PODS; do
  echo "==> Syncing DevSecOps reports into pod higgs/${POD}:/app/reports/..."
  kubectl exec -n higgs "$POD" -- mkdir -p /app/reports
  for FILE in "$REPORTS_DIR"/*; do
    [[ -f "$FILE" ]] || continue
    BASENAME="$(basename "$FILE")"
    kubectl cp "$FILE" "higgs/${POD}:/app/reports/${BASENAME}"
  done
done

echo "All DevSecOps reports synchronized across running higgs-dapp pods."
