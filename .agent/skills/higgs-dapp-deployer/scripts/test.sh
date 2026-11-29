#!/usr/bin/env bash
# ==============================================================================
# HIGGS Sovereign Web3 dApp — Unit & Integration Test + V8 Coverage (test.sh)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
REPORTS_DIR="$PROJECT_ROOT/reports"
mkdir -p "$REPORTS_DIR"

VERSION="$(node "$PROJECT_ROOT/scripts/version.mjs" --current)"
VITEST_JSON="$REPORTS_DIR/vitest-results.json"
COV_SRC="$PROJECT_ROOT/coverage/coverage-summary.json"
COV_DEST="$REPORTS_DIR/coverage-summary.json"
MD_OUT="$REPORTS_DIR/test-report.md"

echo "========================================================================"
echo "  HIGGS dApp v${VERSION} — Vitest 3 + V8 Coverage Verification"
echo "========================================================================"

cd "$PROJECT_ROOT"

TEST_EXIT=0
CI=true npx vitest run --coverage --reporter=default --reporter=json --outputFile="$VITEST_JSON" < /dev/null || TEST_EXIT=$?

if [[ -f "$COV_SRC" ]]; then
  cp "$COV_SRC" "$COV_DEST"
fi

node - "$VITEST_JSON" "$COV_DEST" "$MD_OUT" "$VERSION" <<'NODE_EOF'
import fs from 'node:fs';

const [, , vitestJsonPath, covPath, mdPath, version] = process.argv;

let numSuites = 0;
let passedSuites = 0;
let failedSuites = 0;
let numTests = 0;
let passedTests = 0;
let failedTests = 0;

if (fs.existsSync(vitestJsonPath)) {
  const vt = JSON.parse(fs.readFileSync(vitestJsonPath, 'utf8'));
  numSuites = vt.numTotalTestSuites ?? (vt.testResults || []).length;
  passedSuites = vt.numPassedTestSuites ?? numSuites;
  failedSuites = vt.numFailedTestSuites ?? 0;
  numTests = vt.numTotalTests ?? 0;
  passedTests = vt.numPassedTests ?? 0;
  failedTests = vt.numFailedTests ?? 0;
}

let cov = {
  lines: { pct: 'N/A', covered: 0, total: 0 },
  statements: { pct: 'N/A', covered: 0, total: 0 },
  functions: { pct: 'N/A', covered: 0, total: 0 },
  branches: { pct: 'N/A', covered: 0, total: 0 }
};

if (fs.existsSync(covPath)) {
  const rawCov = JSON.parse(fs.readFileSync(covPath, 'utf8'));
  if (rawCov.total) {
    cov = rawCov.total;
  }
}

const gate = failedTests === 0 && numTests > 0 ? 'PASS' : 'FAIL';
const lines = [
  `# HIGGS dApp v${version} — Unit & Integration Test + V8 Coverage Report`,
  '',
  `- **Timestamp:** ${new Date().toISOString()}`,
  `- **Version:** \`v${version}\``,
  `- **Runner:** Vitest 3 + React Testing Library + JSDOM + \`@vitest/coverage-v8\``,
  `- **Gate Status:** **${gate} (${passedTests}/${numTests} assertions passing across ${passedSuites} suites)**`,
  '',
  '## Test Execution Summary',
  '',
  '| Metric | Result |',
  '| :--- | ---: |',
  `| Total Test Suites | ${numSuites} |`,
  `| Passed Test Suites | ${passedSuites} |`,
  `| Failed Test Suites | ${failedSuites} |`,
  `| Total Test Assertions | ${numTests} |`,
  `| Passed Assertions | ${passedTests} |`,
  `| Failed Assertions | ${failedTests} |`,
  '',
  '## V8 Code Coverage Summary (`src/**/*.{js,jsx}`)',
  '',
  '| Dimension | Coverage % | Covered / Total |',
  '| :--- | ---: | ---: |',
  `| Lines | **${cov.lines.pct}%** | ${cov.lines.covered} / ${cov.lines.total} |`,
  `| Statements | **${cov.statements.pct}%** | ${cov.statements.covered} / ${cov.statements.total} |`,
  `| Functions | **${cov.functions.pct}%** | ${cov.functions.covered} / ${cov.functions.total} |`,
  `| Branches | **${cov.branches.pct}%** | ${cov.branches.covered} / ${cov.branches.total} |`,
  ''
];

fs.writeFileSync(mdPath, lines.join('\n') + '\n', 'utf8');
console.log(`Test Report written to: ${mdPath}`);
NODE_EOF

rm -f "$VITEST_JSON"

if [[ "$TEST_EXIT" -ne 0 ]]; then
  echo "Vitest verification failed (exit $TEST_EXIT)." >&2
  exit "$TEST_EXIT"
fi

echo ""
echo "========================================================================"
echo "  HIGGS dApp v${VERSION} — Phase 2: NoMoreSlop Dual-Layer Quality Gate"
echo "========================================================================"
test -f "$PROJECT_ROOT/.agent/skills/no-more-slop-gate/SKILL.md"
TRACKED_ENV="$(git ls-files | grep -E '\.env$|\.env\.' || true)"
if [[ -n "$TRACKED_ENV" ]]; then
  echo "✗ Tracked .env file detected: $TRACKED_ENV" >&2
  exit 1
fi
echo "✓ Secret & .env git hygiene verified (0 tracked .env files)"

if command -v impeccable >/dev/null 2>&1; then
  IMPECCABLE_COUNT="$(impeccable detect --json src/ | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{const arr=JSON.parse(d||"[]").filter(x=>!x.advisory);console.log(arr.length);});')"
  if [[ "$IMPECCABLE_COUNT" != "0" ]]; then
    echo "✗ impeccable detect found $IMPECCABLE_COUNT primary anti-pattern(s) in src/" >&2
    exit 1
  fi
  echo "✓ impeccable detect src/ verified (0 primary UI anti-patterns)"
fi

if command -v jscpd >/dev/null 2>&1; then
  jscpd --min-lines 12 --min-tokens 90 --threshold 0 --exit-code 1 --silent server/server.js src/services/dbrainService.js src/services/dolfactoryService.js src/services/dthalamusService.js src/services/cognitiveEcosystemService.js
  echo "✓ jscpd structural clone check verified (0 clones across gateway & 5-organ ecosystem services)"
fi
