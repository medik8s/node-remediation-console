#!/usr/bin/env bash
# Shared helpers for the e2e scripts.

# Pick ONE container runtime for the whole kind flow and make kind use it too.
# This matters on machines that have both docker and podman installed (common on
# macOS): kind, the console container, and teardown must all use the same engine,
# otherwise the console can't join kind's container network.
#
# Honors CONTAINER_RUNTIME=docker|podman if set. Otherwise prefers whichever
# daemon is actually reachable (docker first), falling back to whatever exists.
# Exports RUNTIME, and KIND_EXPERIMENTAL_PROVIDER=podman when podman is chosen.
detect_runtime() {
  if [ -n "${CONTAINER_RUNTIME:-}" ]; then
    RUNTIME="${CONTAINER_RUNTIME}"
  elif docker info >/dev/null 2>&1; then
    RUNTIME="docker"
  elif podman info >/dev/null 2>&1; then
    RUNTIME="podman"
  elif command -v docker >/dev/null 2>&1; then
    RUNTIME="docker"
  elif command -v podman >/dev/null 2>&1; then
    RUNTIME="podman"
  else
    echo "No container runtime found (need docker or podman)." >&2
    return 1
  fi

  if [ "${RUNTIME}" = "podman" ]; then
    export KIND_EXPERIMENTAL_PROVIDER=podman
  fi
  export RUNTIME
  return 0
}
