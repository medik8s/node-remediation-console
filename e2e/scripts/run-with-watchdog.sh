#!/usr/bin/env bash
# Run the Cypress suite spec-by-spec under an inactivity watchdog, retrying any
# spec that gets STUCK.
#
# Why per-spec: the OpenShift console under headless Electron occasionally enters
# a renderer stall on a random page — the main thread pegs, so Cypress' own
# per-test timeout (which runs inside that browser) never fires and the run hangs
# indefinitely. The probability grows with the number of navigations, so a single
# all-specs-in-one-process run reliably hangs *somewhere* even though each spec
# passes on its own. Running each spec as its own Cypress process (fresh browser)
# contains the blast radius; a stuck spec is retried instead of killing the whole
# suite.
#
# A genuinely failing spec (assertion/app error) is NOT retried here — Cypress'
# own `retries` config handles flaky assertions inside the process. We only retry
# a *stuck* spec (watchdog kill), which is a different failure mode.
#
# Env:
#   STUCK_TIMEOUT   seconds with no Cypress output that counts as stuck (default 180)
#   SPEC_RETRIES    extra attempts for a stuck spec (default 1)
#   SPECS           space-separated spec list to run (default: all tests/*.cy.ts)
# Any extra CLI args are passed through to every `cypress run` (e.g. --browser chrome).
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
E2E_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
STUCK_TIMEOUT="${STUCK_TIMEOUT:-180}"
SPEC_RETRIES="${SPEC_RETRIES:-1}"

cd "${E2E_DIR}"

# Allow `--spec a,b` passthrough to select the spec list; otherwise discover all.
PASSTHROUGH=()
SELECTED_SPECS=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --spec)
      SELECTED_SPECS="${2:-}"
      shift 2
      ;;
    --spec=*)
      SELECTED_SPECS="${1#--spec=}"
      shift
      ;;
    *)
      PASSTHROUGH+=("$1")
      shift
      ;;
  esac
done

SPEC_LIST=()
EXCLUDED_SPECS=()
if [ -n "${SPECS:-}" ]; then
  # shellcheck disable=SC2206
  SPEC_LIST=(${SPECS})
elif [ -n "${SELECTED_SPECS}" ]; then
  IFS=',' read -r -a SPEC_LIST <<<"${SELECTED_SPECS}"
else
  for f in tests/*.cy.ts; do
    [ -e "$f" ] || continue
    if [[ "$f" == "tests/remediation.cy.ts" &&
          "${CYPRESS_RUN_REMEDIATION:-false}" != "true" ]]; then
      EXCLUDED_SPECS+=("$f")
      continue
    fi
    SPEC_LIST+=("$f")
  done
fi

if [ "${#EXCLUDED_SPECS[@]}" -gt 0 ]; then
  echo ""
  echo "Opt-in spec excluded: ${EXCLUDED_SPECS[*]}"
  echo "Set CYPRESS_RUN_REMEDIATION=true to include it in default discovery."
fi

mtime() { stat -f %m "$1" 2>/dev/null || stat -c %Y "$1" 2>/dev/null || echo 0; }

# Run a single spec under the inactivity watchdog.
#   returns 0 = passed, 1 = failed (real), 124 = stuck (watchdog killed it)
run_spec_once() {
  local spec="$1"
  local log
  log="$(mktemp -t nrc-cypress.XXXXXX)"

  npx cypress run --spec "${spec}" "${PASSTHROUGH[@]}" >"${log}" 2>&1 &
  local cy_pid=$!

  tail -f "${log}" &
  local tail_pid=$!

  local stuck=0
  while kill -0 "${cy_pid}" 2>/dev/null; do
    sleep 10
    if [ "$(( $(date +%s) - $(mtime "${log}") ))" -ge "${STUCK_TIMEOUT}" ]; then
      stuck=1
      echo ""
      echo "=================================================================="
      echo "WATCHDOG: no Cypress output for >=${STUCK_TIMEOUT}s on ${spec}."
      echo "The browser appears STUCK (pegged renderer). Killing this spec."
      echo "=================================================================="
      break
    fi
  done

  kill "${tail_pid}" 2>/dev/null

  if [ "${stuck}" -eq 1 ]; then
    kill -9 "${cy_pid}" 2>/dev/null
    pkill -9 -f "Caches/Cypress/.*/Cypress.app/Contents/MacOS/Cypress" 2>/dev/null
    pkill -9 -f "Cypress Helper" 2>/dev/null
    rm -f "${log}"
    return 124
  fi

  wait "${cy_pid}"
  local rc=$?
  rm -f "${log}"
  return "${rc}"
}

FAILED_SPECS=()
STUCK_SPECS=()
PASSED_SPECS=()
PROCESSED_SPECS=()

for spec in "${SPEC_LIST[@]}"; do
  echo ""
  echo "################################################################"
  echo "# SPEC: ${spec}"
  echo "################################################################"

  attempt=0
  max_attempts=$(( SPEC_RETRIES + 1 ))
  result=0
  while [ "${attempt}" -lt "${max_attempts}" ]; do
    attempt=$(( attempt + 1 ))
    [ "${attempt}" -gt 1 ] && echo ">> Retry ${spec} (attempt ${attempt}/${max_attempts}) after a stuck run."
    run_spec_once "${spec}"
    result=$?
    # Only a stuck run (124) is worth retrying; real pass/fail is final.
    [ "${result}" -ne 124 ] && break
  done

  PROCESSED_SPECS+=("${spec}")

  if [ "${result}" -eq 124 ]; then
    STUCK_SPECS+=("${spec}")
    echo "SPEC RESULT: STUCK ${spec}"
  elif [ "${result}" -ne 0 ]; then
    FAILED_SPECS+=("${spec}")
    echo "SPEC RESULT: FAIL ${spec}"
  else
    PASSED_SPECS+=("${spec}")
    echo "SPEC RESULT: PASS ${spec}"
  fi
done

echo ""
echo "================================================================"
echo "SUITE SUMMARY"
echo "  active specs : ${#SPEC_LIST[@]}"
echo "  processed    : ${#PROCESSED_SPECS[@]}/${#SPEC_LIST[@]}"
echo "  passed       : ${#PASSED_SPECS[@]} ${PASSED_SPECS[*]:-}"
echo "  excluded     : ${#EXCLUDED_SPECS[@]} ${EXCLUDED_SPECS[*]:-}"
echo "  failed      : ${#FAILED_SPECS[@]} ${FAILED_SPECS[*]:-}"
echo "  stuck (gave up after retries): ${#STUCK_SPECS[@]} ${STUCK_SPECS[*]:-}"
echo "================================================================"

if [ "${#FAILED_SPECS[@]}" -gt 0 ]; then
  exit 1
fi
if [ "${#STUCK_SPECS[@]}" -gt 0 ]; then
  exit 124
fi
exit 0
