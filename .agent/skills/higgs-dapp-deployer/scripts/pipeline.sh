#!/usr/bin/env bash
# ==============================================================================
# HIGGS Sovereign Web3 dApp — Full 6-Stage DevSecOps Pipeline (pipeline.sh)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

WITH_NUCLEI=false
DEPLOY_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --with-nuclei)
      WITH_NUCLEI=true
      shift
      ;;
    *)
      DEPLOY_ARGS+=("$1")
      shift
      ;;
  esac
done

bash "$SCRIPT_DIR/version.sh" --check
bash "$SCRIPT_DIR/analyze.sh"
bash "$SCRIPT_DIR/test.sh"
if [[ ${#DEPLOY_ARGS[@]} -gt 0 ]]; then
  bash "$SCRIPT_DIR/deploy.sh" "${DEPLOY_ARGS[@]}"
else
  bash "$SCRIPT_DIR/deploy.sh"
fi
bash "$SCRIPT_DIR/scan.sh"
if [[ "$WITH_NUCLEI" == "true" ]]; then
  bash "$SCRIPT_DIR/vuln-scan.sh" --nuclei-job
else
  bash "$SCRIPT_DIR/vuln-scan.sh"
fi
bash "$SCRIPT_DIR/sync-reports.sh"

echo "========================================================================"
echo "  HIGGS Sovereign Web3 dApp — Full DevSecOps Release Pipeline COMPLETE"
echo "========================================================================"
