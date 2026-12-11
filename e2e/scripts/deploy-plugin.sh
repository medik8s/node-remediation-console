#!/usr/bin/env bash
# Build the console plugin and serve its assets on :9001 with CORS, which is the
# URL the console bridge is pointed at (BRIDGE_PLUGINS).
#
# Runs the http-server in the background and writes its PID to e2e/.plugin.pid so
# run-e2e.sh / CI can stop it afterwards.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
PID_FILE="${REPO_ROOT}/e2e/.plugin.pid"
PLUGIN_PORT="${PLUGIN_PORT:-9001}"

cd "${REPO_ROOT}"

echo "Building plugin (dev build)..."
npm run build-dev

echo "Serving plugin assets on :${PLUGIN_PORT}..."
./node_modules/.bin/http-server dist -p "${PLUGIN_PORT}" -c-1 --cors \
  > "${REPO_ROOT}/e2e/plugin-server.log" 2>&1 &
echo $! > "${PID_FILE}"
echo "Plugin server PID $(cat "${PID_FILE}") (logs: e2e/plugin-server.log)"

# Wait until the manifest is reachable.
for i in $(seq 1 30); do
  if curl -fsS "http://localhost:${PLUGIN_PORT}/plugin-manifest.json" >/dev/null 2>&1; then
    echo "Plugin manifest is serving."
    exit 0
  fi
  sleep 2
done

echo "Plugin server did not come up in time." >&2
exit 1
