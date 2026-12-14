#!/usr/bin/env bash
# Restore the worker node stopped by prepare-remediation.sh.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
E2E_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
RECOVERY_FILE="${E2E_DIR}/.remediation-node"

# shellcheck source=lib.sh
source "${SCRIPT_DIR}/lib.sh"
detect_runtime

TARGET="${E2E_REMEDIATION_NODE:-}"
if [ -z "${TARGET}" ] && [ -f "${RECOVERY_FILE}" ]; then
  TARGET="$(tr -d '[:space:]' < "${RECOVERY_FILE}")"
fi

if [ -z "${TARGET}" ]; then
  echo "No remediation node to recover." >&2
  exit 0
fi

echo "Restarting kubelet on ${TARGET}..."
"${RUNTIME}" exec "${TARGET}" systemctl start kubelet
kubectl delete nodehealthcheck nhc-e2e-remediation --ignore-not-found --wait=false
echo "Kubelet restart requested on ${TARGET}; remediation fixture removal requested."
