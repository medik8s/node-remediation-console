#!/usr/bin/env bash
# Start the OpenShift/OKD console bridge against the kind cluster, with the
# Node Remediation Console plugin loaded.
#
# This is a kind-specific variant of the repo's top-level start-console.sh:
#  - off-cluster bearer-token auth using a minted ServiceAccount token
#  - no Thanos/Alertmanager wiring (kind has no openshift monitoring stack)
#  - host networking on Linux/CI so the container can reach the kind API server
#    and the plugin server on :9001
#
# Writes the container id/PID to e2e/.console.pid.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
PID_FILE="${REPO_ROOT}/e2e/.console.pid"

# shellcheck source=lib.sh
source "${SCRIPT_DIR}/lib.sh"

CONSOLE_IMAGE="${CONSOLE_IMAGE:-quay.io/openshift/origin-console:latest}"
CONSOLE_PORT="${CONSOLE_PORT:-9000}"
PLUGIN_NAME="node-remediation-console-plugin"
PLUGIN_PORT="${PLUGIN_PORT:-9001}"
CLUSTER_NAME="nrc-e2e"

# Mint a cluster-admin token for the bridge.
kubectl create serviceaccount console-bridge -n default --dry-run=client -o yaml \
  | kubectl apply -f -
kubectl create clusterrolebinding console-bridge-admin \
  --clusterrole=cluster-admin \
  --serviceaccount=default:console-bridge \
  --dry-run=client -o yaml | kubectl apply -f -

TOKEN="$(kubectl create token console-bridge -n default --duration=24h)"
API_SERVER="$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}')"

export BRIDGE_USER_AUTH="disabled"
export BRIDGE_K8S_MODE="off-cluster"
export BRIDGE_K8S_AUTH="bearer-token"
export BRIDGE_K8S_MODE_OFF_CLUSTER_SKIP_VERIFY_TLS="true"
export BRIDGE_K8S_AUTH_BEARER_TOKEN="${TOKEN}"
export BRIDGE_USER_SETTINGS_LOCATION="localstorage"

detect_runtime

# The default console image is multi-arch (amd64 + arm64), so it runs natively on
# both — no emulation. Set CONSOLE_PLATFORM (e.g. linux/amd64) only when pinning
# an older, amd64-only tag on an arm64 host.
CONSOLE_PLATFORM=${CONSOLE_PLATFORM-}
PLATFORM_FLAG=${CONSOLE_PLATFORM:+--platform=$CONSOLE_PLATFORM}

RUN_ARGS=()
if [ "$(uname -s)" = "Linux" ]; then
  # Host networking: reach the kind API server (127.0.0.1:port from kubeconfig)
  # and the host plugin server via localhost.
  export BRIDGE_K8S_MODE_OFF_CLUSTER_ENDPOINT="${API_SERVER}"
  export BRIDGE_PLUGINS="${PLUGIN_NAME}=http://localhost:${PLUGIN_PORT}"
  RUN_ARGS=(--network=host)
else
  # macOS: no host networking. Join the kind container network and reach the API
  # server by the control-plane container name (TLS verify is already skipped);
  # reach the host plugin server via the runtime's host-gateway alias.
  export BRIDGE_K8S_MODE_OFF_CLUSTER_ENDPOINT="https://${CLUSTER_NAME}-control-plane:6443"
  RUN_ARGS=(--network kind -p "${CONSOLE_PORT}:9000")
  if [ "${RUNTIME}" = "podman" ]; then
    export BRIDGE_PLUGINS="${PLUGIN_NAME}=http://host.containers.internal:${PLUGIN_PORT}"
  else
    export BRIDGE_PLUGINS="${PLUGIN_NAME}=http://host.docker.internal:${PLUGIN_PORT}"
    RUN_ARGS+=(--add-host=host.docker.internal:host-gateway)
  fi
fi

echo "API Server:    ${BRIDGE_K8S_MODE_OFF_CLUSTER_ENDPOINT}"
echo "Console Image: ${CONSOLE_IMAGE}"
echo "Console URL:   http://localhost:${CONSOLE_PORT}"
echo "Runtime:       ${RUNTIME} (platform: ${CONSOLE_PLATFORM:-native})"

CID="$(${RUNTIME} run --pull always --rm -d ${PLATFORM_FLAG} "${RUN_ARGS[@]}" \
  --env-file <(set | grep BRIDGE) "${CONSOLE_IMAGE}")"

echo "${CID}" > "${PID_FILE}"
echo "Console container ${CID}"

# Wait for the console to answer.
for i in $(seq 1 30); do
  if curl -fsS "http://localhost:${CONSOLE_PORT}/" >/dev/null 2>&1; then
    echo "Console is up."
    exit 0
  fi
  sleep 2
done

echo "Console did not come up in time." >&2
${RUNTIME} logs "${CID}" || true
exit 1
