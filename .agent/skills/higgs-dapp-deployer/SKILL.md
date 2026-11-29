---
name: higgs-dapp-deployer
description: Packages, scans, containerizes, and deploys the HIGGS Sovereign Web3 Social Network dApp (dapp.higgs.global, higgs.global, www.higgs.global) to a local Kubernetes cluster (Kind) or production Kubernetes environment. Enforces SemVer 2.0.0 lockstep governance, ESLint SAST static analysis, Vitest V8 code coverage, hardened multi-stage Alpine Docker builds (apk upgrade, npm runtime strip, /reports/* 403 lockdown), Trivy/Grype CVE scanning with remediation playbooks, in-cluster Nuclei network vulnerability scanning, and zero-downtime Kubernetes rollouts.
---

# HIGGS Sovereign Web3 dApp Deployer Skill (`higgs-dapp-deployer`)

This skill orchestrates the complete DevSecOps release, security verification, containerization, and Kubernetes deployment lifecycle for the **HIGGS Sovereign Web3 Social Network dApp** (`higgs-boson-dapp`) in `/Users/dcarrith/Repositories/higgs/dApp`.

Modeled on `vast-deployer` and `higgs-deployer`, this skill unites sovereign React 19 + Chia DataLayer (`DIG`) gateway delivery with defense-in-depth container hardening and automated vulnerability auditing.

---

## 1. Architecture & Coexistence Topology

- **Namespace:** `higgs`
- **Workload:** `deployment/higgs-dapp` (2 replicas, `RollingUpdate` with `maxUnavailable: 0, maxSurge: 1`)
- **Node & Storage Affinity:** Prefers `worker: dapps` (`kind-worker2`) and uses `podAffinity` (`topologyKey: kubernetes.io/hostname`) so all replicas co-locate with the `higgs-datastores-pvc` (`ReadWriteOnce`) persistent volume without multi-node attach conflicts.
- **Container Runtime:** Hardened multi-stage `node:20-alpine` (`apk update && apk upgrade --no-cache`, runtime `npm`/`npx`/`yarn` CLI stripped to eliminate bundled package-manager CVEs) running:
  - **Nginx (`:80`):** Serves static Vite 6 SPA, enforces security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `server_tokens off`), blocks dotfiles (`404`) and raw `/reports/*` (`403 Forbidden`), and proxies `/api/`, `/quarky-api/`, and `/comfyui-api/`.
  - **DIG DataLayer Gateway (`server/server.js` on `127.0.0.1:3001`):** Zero-dependency ESM Node.js Streamable-HTTP (`application/x-ndjson`) & Dual-Mode `SEP-2640` (`/api/mcp`) gateway bridging in-cluster `chaimcp` (`CHIA_MCP_URL` + `secret/chaimcp-secrets`), `dolfactory.to v1.9.0` (`@dolfactory/core v1.8.0`), `dthalamus.to v1.17.0` (`@dthalamus/core v1.12.0`), `dbrain.to v3.26.3` (`@dbrain/core v3.26.3`), `cbrain.to v3.26.3`, `liquidi.sh v3.26.3`, `xchandles`, and `not.bot` (`did:julia`) with default-ON XFF-spoof-proof rate limiting (`429` + `Retry-After: 60`) and `SEALED_BY_DEFAULT` wire hygiene.
- **Ingress Coexistence vs. Root-Domain Cutover:**
  - **Coexistence Mode (Default when `ingress/higgs-web` exists):** Applies `k8s/ingress-coexist.yaml` (`dapp.higgs.global` + `dapp-higgs-global-tls`) so `higgs-web` (legacy pool/site on `higgs.global`) is undisturbed and NGINX Ingress Admission Webhooks never reject overlapping host paths.
  - **Root-Domain Cutover Mode (`--cutover-root-domain`):** Retires legacy `ingress/higgs-web` on `higgs.global` and applies full tri-host `k8s/ingress.yaml` (`higgs.global`, `www.higgs.global`, `dapp.higgs.global`).

---

## 2. Semantic Versioning (SemVer 2.0.0) Governance

Every build, container image, and Kubernetes rollout MUST carry an immutable `v<MAJOR.MINOR.PATCH>` tag synchronized from `/VERSION` (`:latest` is NEVER used in `k8s/deployment.yaml`).

- **Canonical Source:** [`VERSION`](../../../../VERSION) + [`CHANGELOG.md`](../../../../CHANGELOG.md)
- **Synchronized Targets (verified by `scripts/version.mjs --check`):**
  1. `VERSION`
  2. `package.json` (`"version"`)
  3. `Dockerfile` (`ARG HIGGS_VERSION`)
  4. `k8s/deployment.yaml` (`app.kubernetes.io/version`, `HIGGS_APP_VERSION`, and `image: higgs-dapp:v<SEMVER>`)

### Version Commands
```bash
# Print current canonical version
bash .agent/skills/higgs-dapp-deployer/scripts/version.sh --current

# Fail fast if any manifest or Dockerfile drifted from VERSION
bash .agent/skills/higgs-dapp-deployer/scripts/version.sh --check

# Bump SemVer across all files (patch | minor | major | X.Y.Z)
bash .agent/skills/higgs-dapp-deployer/scripts/version.sh --bump minor
```

---

## 3. 6-Stage DevSecOps Release Pipeline

### Quick One-Command Release & Security Audit
```bash
# Full pipeline: SemVer check -> ESLint SAST -> Vitest V8 -> Build & Kind Deploy -> Trivy Scan -> Sync Reports
bash .agent/skills/higgs-dapp-deployer/scripts/pipeline.sh

# Include in-cluster Nuclei network vulnerability scan
bash .agent/skills/higgs-dapp-deployer/scripts/pipeline.sh --with-nuclei
```

### Stage-by-Stage Execution

#### Stage 1: Static Code & Security Analysis (`analyze.sh`)
Runs ESLint across React 19 components, Web3/Rue/dbrain services, and `server/server.js`. Outputs `reports/analysis-report.json` and `reports/analysis-report.md`.
```bash
bash .agent/skills/higgs-dapp-deployer/scripts/analyze.sh
```

#### Stage 2: Unit & Integration Suite + V8 Coverage (`test.sh`)
Executes all Vitest suites with `@vitest/coverage-v8` (`json-summary` + `text`) and generates `reports/coverage-summary.json` and `reports/test-report.md`.
```bash
bash .agent/skills/higgs-dapp-deployer/scripts/test.sh
```

#### Stage 3: Container Build, Kind Load & Zero-Downtime Rollout (`deploy.sh`)
Verifies SemVer lockstep, builds `higgs-dapp:v<VERSION>` with OCI provenance labels, loads the image into Kind (`kind load docker-image higgs-dapp:v<VERSION> --name kind`), applies PVC/Service/Certificate/Ingress/Deployment manifests in namespace `higgs`, records `kubernetes.io/change-cause`, and waits for `2/2` readiness.
```bash
# Standard deployment (preserves live secrets & auto-detects ingress coexistence)
bash .agent/skills/higgs-dapp-deployer/scripts/deploy.sh

# Bump patch version and deploy in one step
bash .agent/skills/higgs-dapp-deployer/scripts/deploy.sh --bump patch

# Full sovereign cutover of higgs.global + www.higgs.global + dapp.higgs.global
bash .agent/skills/higgs-dapp-deployer/scripts/deploy.sh --cutover-root-domain
```

#### Stage 4: Container & Dependency Vulnerability Scan (`scan.sh`)
Scans `higgs-dapp:v<VERSION>` using **Trivy** (with **Grype** fallback) across Alpine OS packages and Node.js binaries/modules. Generates:
- `reports/security-scan.json` (raw machine-readable SARIF/JSON report)
- `reports/security-report.md` (severity matrix & package inventory)
- `reports/action-plan.md` (prioritized administrator remediation playbook)
```bash
bash .agent/skills/higgs-dapp-deployer/scripts/scan.sh
```

#### Stage 5: In-Cluster Network Vulnerability Scan (`vuln-scan.sh`)
Deploys ephemeral Kubernetes Job `higgs-dapp-vuln-scanner` (`projectdiscovery/nuclei`) inside namespace `higgs` to probe `http://higgs-dapp-service.higgs.svc.cluster.local:80` for misconfigurations, exposed secrets/dotfiles, missing headers, and known CVEs. Generates `reports/vuln-scan.json` and `reports/vuln-scan-report.md`.
```bash
bash .agent/skills/higgs-dapp-deployer/scripts/vuln-scan.sh
```

#### Stage 6: Pod Telemetry Sync (`sync-reports.sh`)
Copies generated `reports/*` into `/app/reports/` on all running `higgs-dapp` pods. Public HTTP requests to `/reports/*` are strictly blocked (`403 Forbidden`) at Nginx, while authorized administrators (`Authorization: Bearer <HIGGS_ADMIN_TOKEN>` or verified `X-Higgs-Admin-Did`) can query `/api/admin/reports`.
```bash
bash .agent/skills/higgs-dapp-deployer/scripts/sync-reports.sh
```

---

## 4. Verification & Rollback Commands

```bash
# Check pod health, image version, and rollout history
kubectl get pods,svc,pvc,ingress -n higgs -l app=higgs-dapp
kubectl rollout history deployment/higgs-dapp -n higgs

# Verify live gateway SemVer health endpoint
curl -sk https://dapp.higgs.global/api/health

# Verify public /reports/* lockdown (must return HTTP 403)
curl -sk -o /dev/null -w "%{http_code}\n" https://dapp.higgs.global/reports/security-report.md

# Instant rollback to previous revision if needed
kubectl rollout undo deployment/higgs-dapp -n higgs
```
