#!/usr/bin/env bash
# HIGGS dApp SemVer 2.0.0 CLI Wrapper
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"

exec node "$PROJECT_ROOT/scripts/version.mjs" "$@"
