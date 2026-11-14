#!/usr/bin/env bash
# ==============================================================================
# HIGGS Sovereign Web3 dApp — SemVer Build & Kubernetes Deployment (deploy.sh)
# ==============================================================================
# Usage:
#   bash .agent/skills/higgs-dapp-deployer/scripts/deploy.sh [options]
#
# Options:
#   --bump <patch|minor|major|X.Y.Z>  Bump canonical SemVer across manifests first
#   --version <X.Y.Z>                 Override target version explicitly
#   --skip-build                      Skip Docker build & Kind image load
#   --dry-run                         Verify SemVer & render plan without mutating K8s
#   --tag                             Create annotated git tag v<VERSION> after rollout
#   --cutover-root-domain             Retire ingress/higgs-web on higgs.global and
#                                     apply tri-host k8s/ingress.yaml
#   --cluster <name>                  Kind cluster name (default: kind)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../../.." && pwd)"
K8S_DIR="$PROJECT_ROOT/k8s"

BUMP_KIND=""
OVERRIDE_VERSION=""
SKIP_BUILD=false
DRY_RUN=false
CREATE_GIT_TAG=false
CUTOVER_ROOT_DOMAIN=false
KIND_CLUSTER_NAME="kind"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --bump)
      BUMP_KIND="${2:-}"
      shift 2
      ;;
    --version)
      OVERRIDE_VERSION="${2:-}"
      shift 2
      ;;
    --skip-build)
      SKIP_BUILD=true
      shift
      ;;
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    --tag)
      CREATE_GIT_TAG=true
      shift
      ;;
    --cutover-root-domain)
      CUTOVER_ROOT_DOMAIN=true
      shift
      ;;
    --cluster)
      KIND_CLUSTER_NAME="${2:-kind}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 2
      ;;
  esac
done

cd "$PROJECT_ROOT"

if [[ -n "$BUMP_KIND" ]]; then
  node "$PROJECT_ROOT/scripts/version.mjs" --bump "$BUMP_KIND"
elif [[ -n "$OVERRIDE_VERSION" ]]; then
  node "$PROJECT_ROOT/scripts/version.mjs" --bump "$OVERRIDE_VERSION"
fi

echo "==> [1/5] Verifying SemVer 2.0.0 lockstep across all manifests..."
node "$PROJECT_ROOT/scripts/version.mjs" --check

VERSION="$(node "$PROJECT_ROOT/scripts/version.mjs" --current)"
IMAGE_TAG="higgs-dapp:v${VERSION}"
GIT_SHA="$(git -C "$PROJECT_ROOT" rev-parse --short HEAD 2>/dev/null || echo "local")"
BUILD_DATE="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

echo "========================================================================"
echo "  HIGGS Sovereign Web3 dApp Release Pipeline — v${VERSION} (${GIT_SHA})"
echo "  Image:    ${IMAGE_TAG}"
echo "  Dry Run:  ${DRY_RUN}"
echo "  Cutover:  ${CUTOVER_ROOT_DOMAIN}"
echo "========================================================================"

if [[ "$DRY_RUN" == "true" ]]; then
  echo "[DRY RUN] Would build ${IMAGE_TAG}, load into kind (${KIND_CLUSTER_NAME}), and apply ${K8S_DIR}/ to namespace higgs."
  exit 0
fi

if [[ "$SKIP_BUILD" == "false" ]]; then
  echo "==> [2/5] Building hardened multi-stage container image ${IMAGE_TAG}..."
  docker build \
    --build-arg HIGGS_VERSION="${VERSION}" \
    --build-arg HIGGS_GIT_SHA="${GIT_SHA}" \
    --build-arg HIGGS_BUILD_DATE="${BUILD_DATE}" \
    -t "${IMAGE_TAG}" \
    -t "higgs-dapp:latest" \
    -f "$PROJECT_ROOT/Dockerfile" \
    "$PROJECT_ROOT"

  CURRENT_CTX="$(kubectl config current-context 2>/dev/null || echo "")"
  if [[ "$CURRENT_CTX" == kind-* ]] || command -v kind >/dev/null 2>&1; then
    echo "==> [3/5] Loading ${IMAGE_TAG} into Kind cluster '${KIND_CLUSTER_NAME}'..."
    kind load docker-image "${IMAGE_TAG}" --name "${KIND_CLUSTER_NAME}"
  fi
else
  echo "==> [2/5] Skipping Docker build & Kind load (--skip-build)."
fi

echo "==> [4/5] Applying Kubernetes manifests in namespace 'higgs'..."
kubectl get namespace higgs >/dev/null 2>&1 || kubectl create namespace higgs

kubectl apply -f "$K8S_DIR/pvc.yaml"
kubectl apply -f "$K8S_DIR/service.yaml"

if kubectl api-resources 2>/dev/null | grep -q "certificates.*cert-manager.io"; then
  kubectl apply -f "$K8S_DIR/certificate.yaml"
else
  echo "    (cert-manager CRD not detected; skipping certificate.yaml)"
fi

if [[ "$CUTOVER_ROOT_DOMAIN" == "true" ]]; then
  if kubectl get ingress higgs-web -n higgs >/dev/null 2>&1; then
    echo "    Retiring legacy ingress/higgs-web for sovereign root-domain cutover..."
    kubectl delete ingress higgs-web -n higgs
  fi
  kubectl apply -f "$K8S_DIR/ingress.yaml"
else
  if kubectl get ingress higgs-web -n higgs >/dev/null 2>&1; then
    echo "    Detected active ingress/higgs-web on higgs.global -> applying coexistence ingress (dapp.higgs.global)..."
    kubectl apply -f "$K8S_DIR/ingress-coexist.yaml"
  else
    kubectl apply -f "$K8S_DIR/ingress.yaml"
  fi
fi

kubectl apply -f "$K8S_DIR/deployment.yaml"
if [[ "$SKIP_BUILD" == "false" ]]; then
  kubectl rollout restart deployment/higgs-dapp -n higgs
fi
kubectl annotate deployment/higgs-dapp -n higgs \
  kubernetes.io/change-cause="Release v${VERSION} (${GIT_SHA}) deployed at ${BUILD_DATE}" \
  --overwrite

echo "==> [5/5] Waiting for zero-downtime rollout of deployment/higgs-dapp..."
kubectl rollout status deployment/higgs-dapp -n higgs --timeout=150s

if [[ "$CREATE_GIT_TAG" == "true" ]]; then
  if git rev-parse "v${VERSION}" >/dev/null 2>&1; then
    echo "    Git tag v${VERSION} already exists; skipping."
  else
    git tag -a "v${VERSION}" -m "HIGGS Sovereign Web3 dApp Release v${VERSION}"
    echo "    Created annotated git tag v${VERSION}."
  fi
fi

echo ""
echo "Deployment of HIGGS Sovereign Web3 dApp v${VERSION} complete:"
kubectl get pods,svc,pvc,ingress -n higgs -l app=higgs-dapp 2>/dev/null || kubectl get pods -n higgs
