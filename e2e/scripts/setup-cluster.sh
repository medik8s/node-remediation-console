#!/usr/bin/env bash
# Create (or reuse) a kind cluster for the console plugin e2e suite.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLUSTER_NAME="nrc-e2e"

# Select the container runtime before kind runs (sets KIND_EXPERIMENTAL_PROVIDER
# when podman is chosen) so the whole flow uses one engine.
# shellcheck source=lib.sh
source "${SCRIPT_DIR}/lib.sh"
detect_runtime
echo "Using container runtime: ${RUNTIME}"

if kind get clusters 2>/dev/null | grep -qx "${CLUSTER_NAME}"; then
  echo "kind cluster '${CLUSTER_NAME}' already exists, reusing it."
else
  echo "Creating kind cluster '${CLUSTER_NAME}'..."
  kind create cluster \
    --name "${CLUSTER_NAME}" \
    --config "${SCRIPT_DIR}/kind-config.yaml" \
    --wait 180s
fi

kubectl cluster-info --context "kind-${CLUSTER_NAME}"

kubectl label node \
  --selector='!node-role.kubernetes.io/control-plane' \
  node-role.kubernetes.io/worker= \
  --overwrite
kubectl get nodes --show-labels
