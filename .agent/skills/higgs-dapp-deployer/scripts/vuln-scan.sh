#!/usr/bin/env bash
# ==============================================================================
# HIGGS Sovereign Web3 dApp — Live Endpoint & Nuclei Vulnerability Scan (vuln-scan.sh)
# ==============================================================================
# Runs active live HTTP security conformance probes against the deployed
# higgs-dapp pods in namespace 'higgs' (security headers, server_tokens off,
# /reports/* 403 lockdown, /.env 404 dotfile guard, /api/admin/reports 403 RBAC,
# and SSRF cloud-metadata blocking), plus optional in-cluster Nuclei Job (--nuclei-job).
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
SKILL_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPORTS_DIR="$PROJECT_ROOT/reports"
mkdir -p "$REPORTS_DIR"

RUN_NUCLEI_JOB=false
if [[ "${1:-}" == "--nuclei-job" ]]; then
  RUN_NUCLEI_JOB=true
fi

VERSION="$(node "$PROJECT_ROOT/scripts/version.mjs" --current)"
VULN_JSON="$REPORTS_DIR/vuln-scan.json"
VULN_MD="$REPORTS_DIR/vuln-scan-report.md"

echo "========================================================================"
echo "  HIGGS dApp v${VERSION} — Live Endpoint & Network Security Audit"
echo "========================================================================"

POD="$(kubectl get pods -n higgs -l app=higgs-dapp --field-selector=status.phase=Running -o jsonpath='{.items[0].metadata.name}' 2>/dev/null || true)"
if [[ -z "$POD" ]]; then
  echo "Error: No running higgs-dapp pod found in namespace 'higgs'." >&2
  exit 1
fi

echo "==> [1/2] Executing live HTTP security boundary probes inside pod ${POD}..."
PROBE_JSON="$(kubectl exec -n higgs "$POD" -- node -e '
(async () => {
  const base = "http://127.0.0.1:80";
  const checks = [];

  // 1. Root headers & server_tokens off
  const rootRes = await fetch(base + "/");
  const serverHdr = rootRes.headers.get("server") || "";
  const xcto = rootRes.headers.get("x-content-type-options") || "";
  const xfo = rootRes.headers.get("x-frame-options") || "";
  const refPol = rootRes.headers.get("referrer-policy") || "";
  checks.push({
    id: "SEC-HDR-001",
    name: "Nginx server_tokens off (no version disclosure)",
    passed: !/nginx\/\d/i.test(serverHdr),
    observed: serverHdr || "omitted"
  });
  checks.push({
    id: "SEC-HDR-002",
    name: "X-Content-Type-Options: nosniff",
    passed: xcto.toLowerCase() === "nosniff",
    observed: xcto || "missing"
  });
  checks.push({
    id: "SEC-HDR-003",
    name: "X-Frame-Options: SAMEORIGIN",
    passed: xfo.toUpperCase() === "SAMEORIGIN",
    observed: xfo || "missing"
  });
  checks.push({
    id: "SEC-HDR-004",
    name: "Referrer-Policy enforced",
    passed: refPol.length > 0,
    observed: refPol || "missing"
  });

  // 2. /reports/* 403 Forbidden lockdown
  const repRes = await fetch(base + "/reports/security-report.md");
  checks.push({
    id: "SEC-ACL-001",
    name: "Public static /reports/* locked down (HTTP 403)",
    passed: repRes.status === 403,
    observed: "HTTP " + repRes.status
  });

  // 3. Dotfile /.env 404 lockdown
  const envRes = await fetch(base + "/.env");
  checks.push({
    id: "SEC-ACL-002",
    name: "Hidden dotfile /.env blocked (HTTP 404)",
    passed: envRes.status === 404 || envRes.status === 403,
    observed: "HTTP " + envRes.status
  });

  // 4. Unauthenticated /api/admin/reports blocked
  const admRes = await fetch(base + "/api/admin/reports");
  checks.push({
    id: "SEC-RBAC-001",
    name: "Unauthenticated /api/admin/reports rejected (HTTP 403)",
    passed: admRes.status === 403,
    observed: "HTTP " + admRes.status
  });

  // 5. SSRF protection on Quarky & dbrain proxies
  const ssrfQuarky = await fetch(base + "/api/quarky/models?endpoint=" + encodeURIComponent("http://169.254.169.254/latest/meta-data/"));
  checks.push({
    id: "SEC-SSRF-001",
    name: "Quarky proxy blocks AWS/cloud metadata SSRF",
    passed: ssrfQuarky.status === 400 || ssrfQuarky.status === 403,
    observed: "HTTP " + ssrfQuarky.status
  });

  const ssrfDbrain = await fetch(base + "/api/dbrain/health?endpoint=" + encodeURIComponent("http://169.254.169.254/"));
  checks.push({
    id: "SEC-SSRF-002",
    name: "Ecosystem dbrain/cbrain/liquidish proxy blocks SSRF (HTTP 403)",
    passed: ssrfDbrain.status === 403,
    observed: "HTTP " + ssrfDbrain.status
  });

  // 6. Health version telemetry
  const healthRes = await fetch(base + "/api/health");
  const healthJson = await healthRes.json();
  checks.push({
    id: "SEC-OPS-001",
    name: "Gateway /api/health reports canonical SemVer",
    passed: healthRes.status === 200 && Boolean(healthJson.version),
    observed: "v" + (healthJson.version || "missing")
  });

  process.stdout.write(JSON.stringify({ pod: process.env.HOSTNAME || "higgs-dapp", checks }));
})();
')"

NUCLEI_FINDINGS="[]"
if [[ "$RUN_NUCLEI_JOB" == "true" ]]; then
  echo "==> [1b/2] Running in-cluster Nuclei Job higgs-dapp-vuln-scanner..."
  kubectl apply -f "$SKILL_DIR/resources/k8s/51-vuln-scanner-config.yaml" >/dev/null
  kubectl delete job higgs-dapp-vuln-scanner -n higgs --ignore-not-found=true >/dev/null
  kubectl apply -f "$SKILL_DIR/resources/k8s/50-vuln-scanner-job.yaml" >/dev/null
  if kubectl wait --for=condition=complete --timeout=180s job/higgs-dapp-vuln-scanner -n higgs >/dev/null 2>&1; then
    RAW_LOGS="$(kubectl logs job/higgs-dapp-vuln-scanner -n higgs 2>/dev/null || true)"
    NUCLEI_FINDINGS="$(printf '%s\n' "$RAW_LOGS" | grep '^{' | jq -s '.' 2>/dev/null || echo '[]')"
  fi
  kubectl delete job higgs-dapp-vuln-scanner -n higgs --ignore-not-found=true >/dev/null 2>&1 || true
fi

echo "==> [2/2] Writing vuln-scan.json and vuln-scan-report.md..."
node - "$VULN_JSON" "$VULN_MD" "$VERSION" "$PROBE_JSON" "$NUCLEI_FINDINGS" <<'NODE_EOF'
import fs from 'node:fs';

const [, , jsonOut, mdOut, version, probeRaw, nucleiRaw] = process.argv;
const probe = JSON.parse(probeRaw);
const nuclei = JSON.parse(nucleiRaw || '[]');

const failedChecks = (probe.checks || []).filter((c) => !c.passed);
const payload = {
  timestamp: new Date().toISOString(),
  version,
  pod: probe.pod,
  passedCount: probe.checks.length - failedChecks.length,
  totalChecks: probe.checks.length,
  checks: probe.checks,
  nucleiFindings: nuclei
};
fs.writeFileSync(jsonOut, JSON.stringify(payload, null, 2) + '\n', 'utf8');

const gate = failedChecks.length === 0 ? 'PASS (All Live Security Boundaries Enforced)' : `FAIL (${failedChecks.length} Boundary Failures)`;
const lines = [
  `# HIGGS dApp v${version} — Live Network & Endpoint Security Conformance Report`,
  '',
  `- **Timestamp:** ${payload.timestamp}`,
  `- **Inspected Pod:** \`${probe.pod}\` (namespace \`higgs\`)`,
  `- **Security Gate:** **${gate} (${payload.passedCount}/${payload.totalChecks} checks passing)**`,
  '',
  '## Active Security Boundary Probes',
  '',
  '| Check ID | Control Verification | Status | Observed |',
  '| :--- | :--- | :--- | :--- |',
  ...probe.checks.map((c) => `| \`${c.id}\` | ${c.name} | **${c.passed ? 'PASS' : 'FAIL'}** | \`${c.observed}\` |`),
  ''
];

if (nuclei.length > 0) {
  lines.push('## In-Cluster Nuclei Findings', '', `Total Nuclei matches: ${nuclei.length}`);
}

fs.writeFileSync(mdOut, lines.join('\n') + '\n', 'utf8');
console.log(`Live Security Probes: ${payload.passedCount}/${payload.totalChecks} PASSED`);
console.log(`Report written to: ${mdOut}`);
if (failedChecks.length > 0) {
  process.exit(1);
}
NODE_EOF
