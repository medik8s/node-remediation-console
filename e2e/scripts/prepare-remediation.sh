#!/usr/bin/env bash
# Prepare a real remediation state for the opt-in Cypress suite.
#
# Creates the NHC used by tests/remediation.cy.ts, stops kubelet on one kind
# worker, and waits for the NHC controller to report a Remediating phase. At
# least two workers are required: with minHealthy=51%, one unhealthy node is
# below the remediation threshold.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
E2E_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
RECOVERY_FILE="${E2E_DIR}/.remediation-node"
NHC_NAME="nhc-e2e-remediation"

# shellcheck source=lib.sh
source "${SCRIPT_DIR}/lib.sh"
detect_runtime

kubectl apply -f "${E2E_DIR}/fixtures/nhc-remediation.yaml"

mapfile -t WORKERS < <(
  kubectl get nodes \
    --selector node-role.kubernetes.io/worker \
    --no-headers \
    -o custom-columns=NAME:.metadata.name
)

if [ "${#WORKERS[@]}" -lt 2 ]; then
  echo "Remediation tests need at least two worker nodes; found ${#WORKERS[@]}." >&2
  exit 1
fi

TARGET="${WORKERS[0]}"
echo "${TARGET}" > "${RECOVERY_FILE}"
echo "Stopping kubelet on ${TARGET} to simulate an unhealthy node..."
"${RUNTIME}" exec "${TARGET}" systemctl stop kubelet

READY="True"
ELAPSED=0
while [ "${READY}" = "True" ] && [ "${ELAPSED}" -lt 180 ]; do
  READY="$(
    kubectl get node "${TARGET}" \
      -o jsonpath='{.status.conditions[?(@.type=="Ready")].status}'
  )"
  if [ "${READY}" = "True" ]; then
    sleep 5
    ELAPSED="$((ELAPSED + 5))"
  fi
done

if [ "${READY}" = "True" ]; then
  echo "Timed out waiting for ${TARGET} to become NotReady." >&2
  exit 1
fi

echo "${TARGET} is NotReady. Waiting for the NHC to enter Remediating..."
kubectl wait \
  --for=jsonpath='{.status.phase}'=Remediating \
  "nodehealthcheck/${NHC_NAME}" \
  --timeout=420s

echo "Remediation state is ready (NHC=${NHC_NAME}, unhealthy node=${TARGET})."
