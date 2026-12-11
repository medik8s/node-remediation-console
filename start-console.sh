#!/usr/bin/env bash

set -euo pipefail

CONSOLE_IMAGE=${CONSOLE_IMAGE:="quay.io/openshift/origin-console:latest"}
CONSOLE_PORT=${CONSOLE_PORT:=9000}
PLUGIN_NAME=node-remediation-console-plugin
CONSOLE_PLATFORM=${CONSOLE_PLATFORM-}
PLATFORM_FLAG=${CONSOLE_PLATFORM:+--platform=$CONSOLE_PLATFORM}

echo "Starting local OpenShift console..."

BRIDGE_USER_AUTH="disabled"
BRIDGE_K8S_MODE="off-cluster"
BRIDGE_K8S_AUTH="bearer-token"
BRIDGE_K8S_MODE_OFF_CLUSTER_SKIP_VERIFY_TLS=true
BRIDGE_K8S_MODE_OFF_CLUSTER_ENDPOINT=$(oc whoami --show-server)
BRIDGE_K8S_MODE_OFF_CLUSTER_THANOS=$(oc -n openshift-config-managed get configmap monitoring-shared-config -o jsonpath='{.data.thanosPublicURL}')
BRIDGE_K8S_MODE_OFF_CLUSTER_ALERTMANAGER=$(oc -n openshift-config-managed get configmap monitoring-shared-config -o jsonpath='{.data.alertmanagerPublicURL}')
BRIDGE_K8S_AUTH_BEARER_TOKEN=$(oc whoami --show-token 2>/dev/null)
BRIDGE_USER_SETTINGS_LOCATION="localstorage"

echo "API Server: $BRIDGE_K8S_MODE_OFF_CLUSTER_ENDPOINT"
echo "Console Image: $CONSOLE_IMAGE"
echo "Console URL: http://localhost:${CONSOLE_PORT}"

# Choose the container runtime. Honor CONTAINER_RUNTIME if set; otherwise prefer
# podman, falling back to docker.
RUNTIME="${CONTAINER_RUNTIME:-}"
if [ -z "${RUNTIME}" ]; then
    if [ -x "$(command -v podman)" ]; then RUNTIME="podman"; else RUNTIME="docker"; fi
fi
echo "Runtime: ${RUNTIME} (platform: ${CONSOLE_PLATFORM:-native})"

if [ "$(uname -s)" = "Linux" ]; then
    # Host networking on Linux
    BRIDGE_PLUGINS="${PLUGIN_NAME}=http://localhost:9001"
    ${RUNTIME} run --pull always --rm ${PLATFORM_FLAG} --network=host --env-file <(set | grep BRIDGE) $CONSOLE_IMAGE
else
    # macOS: reach the host plugin server via the runtime's host-gateway alias.
    if [ "${RUNTIME}" = "podman" ]; then
        BRIDGE_PLUGINS="${PLUGIN_NAME}=http://host.containers.internal:9001"
        ${RUNTIME} run --pull always --rm ${PLATFORM_FLAG} -p "$CONSOLE_PORT":9000 --env-file <(set | grep BRIDGE) $CONSOLE_IMAGE
    else
        BRIDGE_PLUGINS="${PLUGIN_NAME}=http://host.docker.internal:9001"
        ${RUNTIME} run --pull always --rm ${PLATFORM_FLAG} -p "$CONSOLE_PORT":9000 --env-file <(set | grep BRIDGE) $CONSOLE_IMAGE
    fi
fi