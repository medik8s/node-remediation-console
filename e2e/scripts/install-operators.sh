#!/usr/bin/env bash
# Install the CRDs (and optionally the operators) the console plugin needs.
#
# Two modes:
#   MODE=crd       (default) Apply only the CRDs required for the UI suites
#                  (NodeHealthCheck + SelfNodeRemediationTemplate). Fast, no
#                  controllers. Status fields are simulated by the specs.
#   MODE=operators Install OLM + the NHC and SNR operators via bundles so real
#                  remediation status is produced (needed for remediation suite).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MODE="${MODE:-crd}"
KUBECTL="${KUBECTL:-kubectl}"

# Route every kubectl call through the configured cluster CLI (oc on OpenShift).
kubectl() {
  command "${KUBECTL}" "$@"
}

# CRD sources. Pin these to the operator versions you test against. They can be
# overridden with env vars, or pointed at local files.
NHC_CRD_URL="${NHC_CRD_URL:-https://raw.githubusercontent.com/medik8s/node-healthcheck-operator/main/config/crd/bases/remediation.medik8s.io_nodehealthchecks.yaml}"
SNR_TEMPLATE_CRD_URL="${SNR_TEMPLATE_CRD_URL:-https://raw.githubusercontent.com/medik8s/self-node-remediation/main/config/crd/bases/self-node-remediation.medik8s.io_selfnoderemediationtemplates.yaml}"

crd_exists() {
  kubectl get crd "$1" >/dev/null 2>&1
}

apply_crd_if_missing() {
  local name="$1"
  local url="$2"
  local crd="$3"

  if crd_exists "${crd}"; then
    echo "${name} CRD already installed."
    return
  fi

  echo "Applying ${name} CRD..."
  kubectl apply -f "${url}"
  echo "Waiting for ${name} CRD to be established..."
  kubectl wait --for=condition=Established --timeout=120s "crd/${crd}"
}

apply_crds() {
  apply_crd_if_missing \
    "NodeHealthCheck" \
    "${NHC_CRD_URL}" \
    "nodehealthchecks.remediation.medik8s.io"

  apply_crd_if_missing \
    "SelfNodeRemediationTemplate" \
    "${SNR_TEMPLATE_CRD_URL}" \
    "selfnoderemediationtemplates.self-node-remediation.medik8s.io"

  echo "Seeding sample remediation templates..."
  kubectl apply -f "${SCRIPT_DIR}/../fixtures/snr-templates.yaml"
}

install_operators() {
  # Mirrors the medik8s/tools pattern used by the operator repos: OLM + bundle.
  echo "Installing OLM..."
  operator-sdk olm install --timeout 5m

  echo "Deploying NHC operator bundle..."
  kubectl create namespace nhc-system --dry-run=client -o yaml | kubectl apply -f -
  operator-sdk run bundle "${NHC_BUNDLE_IMG:?set NHC_BUNDLE_IMG for operators mode}" \
    --namespace nhc-system --timeout 5m

  echo "Deploying SNR operator bundle..."
  kubectl create namespace self-node-remediation --dry-run=client -o yaml | kubectl apply -f -
  operator-sdk run bundle "${SNR_BUNDLE_IMG:?set SNR_BUNDLE_IMG for operators mode}" \
    --namespace self-node-remediation --timeout 5m
}

case "${MODE}" in
  crd)
    apply_crds
    ;;
  operators)
    apply_crds
    install_operators
    ;;
  *)
    echo "Unknown MODE='${MODE}' (expected 'crd' or 'operators')" >&2
    exit 1
    ;;
esac

echo "Done (MODE=${MODE})."
