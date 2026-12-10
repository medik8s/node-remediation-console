#!/usr/bin/env bash
# One-shot local runner: cluster -> CRDs -> plugin -> console -> cypress.
#
# Usage:
#   e2e/scripts/run-e2e.sh                 # UI tiers (MODE=crd), keep cluster
#   MODE=operators ... run-e2e.sh          # include Tier 7 (needs bundles)
#   DELETE_CLUSTER=true ... run-e2e.sh     # tear the cluster down at the end
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
E2E_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

cleanup() {
  "${SCRIPT_DIR}/teardown.sh" || true
}
trap cleanup EXIT

"${SCRIPT_DIR}/setup-cluster.sh"
"${SCRIPT_DIR}/install-operators.sh"
"${SCRIPT_DIR}/deploy-plugin.sh"
"${SCRIPT_DIR}/start-console.sh"

cd "${E2E_DIR}"
if [ ! -d node_modules ]; then
  npm ci
fi

SPEC="${SPEC:-}"
if [ -n "${SPEC}" ]; then
  npx cypress run --spec "${SPEC}"
else
  npx cypress run
fi
