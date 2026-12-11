#!/usr/bin/env bash
# Stop the plugin server + console container and (optionally) delete the cluster.
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
CLUSTER_NAME="nrc-e2e"

# shellcheck source=lib.sh
source "${SCRIPT_DIR}/lib.sh"
detect_runtime || RUNTIME="docker"

# Stop console container.
if [ -f "${REPO_ROOT}/e2e/.console.pid" ]; then
  CID="$(cat "${REPO_ROOT}/e2e/.console.pid")"
  echo "Stopping console container ${CID}..."
  ${RUNTIME} stop "${CID}" >/dev/null 2>&1 || true
  rm -f "${REPO_ROOT}/e2e/.console.pid"
fi

# Stop plugin server.
if [ -f "${REPO_ROOT}/e2e/.plugin.pid" ]; then
  PID="$(cat "${REPO_ROOT}/e2e/.plugin.pid")"
  echo "Stopping plugin server PID ${PID}..."
  kill "${PID}" >/dev/null 2>&1 || true
  rm -f "${REPO_ROOT}/e2e/.plugin.pid"
fi

# Delete the kind cluster only when explicitly asked.
if [ "${DELETE_CLUSTER:-false}" = "true" ]; then
  echo "Deleting kind cluster '${CLUSTER_NAME}'..."
  kind delete cluster --name "${CLUSTER_NAME}" || true
fi

echo "Teardown complete."
