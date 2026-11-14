#!/usr/bin/env bash
# ==============================================================================
# HIGGS Sovereign Web3 dApp — Static Code & Security Analysis (analyze.sh)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
REPORTS_DIR="$PROJECT_ROOT/reports"
mkdir -p "$REPORTS_DIR"

VERSION="$(node "$PROJECT_ROOT/scripts/version.mjs" --current)"
JSON_OUT="$REPORTS_DIR/analysis-report.json"
MD_OUT="$REPORTS_DIR/analysis-report.md"

echo "========================================================================"
echo "  HIGGS dApp v${VERSION} — Static Code & SAST Analysis (ESLint 9)"
echo "========================================================================"

cd "$PROJECT_ROOT"

ESLINT_EXIT=0
npx eslint . -f json -o "$JSON_OUT" || ESLINT_EXIT=$?

node - "$JSON_OUT" "$MD_OUT" "$VERSION" "$PROJECT_ROOT" <<'NODE_EOF'
import fs from 'node:fs';
import path from 'node:path';

const [, , jsonPath, mdPath, version, rootDir] = process.argv;
const results = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

let totalFiles = results.length;
let errorCount = 0;
let warningCount = 0;
const findings = [];

for (const file of results) {
  errorCount += file.errorCount || 0;
  warningCount += file.warningCount || 0;
  for (const msg of file.messages || []) {
    findings.push({
      file: path.relative(rootDir, file.filePath),
      line: msg.line || 0,
      column: msg.column || 0,
      severity: msg.severity === 2 ? 'ERROR' : 'WARNING',
      ruleId: msg.ruleId || 'syntax',
      message: msg.message
    });
  }
}

const statusBadge = errorCount === 0 ? 'PASS (0 Errors)' : `FAIL (${errorCount} Errors)`;
const lines = [
  `# HIGGS dApp v${version} — Static Analysis Report`,
  '',
  `- **Timestamp:** ${new Date().toISOString()}`,
  `- **Version:** \`v${version}\``,
  `- **Analyzer:** ESLint 9 (React 19 + Node.js ESM Gateway)`,
  `- **Gate Status:** **${statusBadge}**`,
  '',
  '## Summary Metrics',
  '',
  '| Metric | Count |',
  '| :--- | ---: |',
  `| Scanned Source Files | ${totalFiles} |`,
  `| Errors (Blocking) | ${errorCount} |`,
  `| Warnings (Advisory) | ${warningCount} |`,
  ''
];

if (findings.length > 0) {
  lines.push('## Detailed Findings', '');
  lines.push('| Severity | File | Line | Rule | Message |');
  lines.push('| :--- | :--- | ---: | :--- | :--- |');
  for (const f of findings.slice(0, 100)) {
    const safeMsg = String(f.message).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
    lines.push(`| ${f.severity} | \`${f.file}\` | ${f.line}:${f.column} | \`${f.ruleId}\` | ${safeMsg} |`);
  }
} else {
  lines.push('## Detailed Findings', '', 'Zero static analysis errors or warnings detected across all scanned files.');
}

fs.writeFileSync(mdPath, lines.join('\n') + '\n', 'utf8');
console.log(`Static Analysis Summary: ${totalFiles} files, ${errorCount} errors, ${warningCount} warnings`);
console.log(`Report written to: ${mdPath}`);
NODE_EOF

if [[ "$ESLINT_EXIT" -ne 0 ]]; then
  echo "Static analysis gate failed with ESLint errors (exit $ESLINT_EXIT)." >&2
  exit "$ESLINT_EXIT"
fi
