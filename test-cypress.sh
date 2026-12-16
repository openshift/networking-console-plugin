#!/usr/bin/env bash
#
# Cypress runner for the ui-tests-cy suite.
#
# Flags:
#   -s <spec>   Cypress spec to run (default: ui-tests-cy/tests/all.cy.ts)
#   -g          Open the Cypress GUI instead of running headless
#   -p          Run only ui-tests-cy/tests/populate.cy.ts (create fixtures)
#   -w          Run only ui-tests-cy/tests/wipe-all.cy.ts (remove fixtures)
#
# The default flow re-creates fixtures cleanly before the main spec and
# wipes everything after the run (regardless of pass/fail). It uses the same
# two fixture specs so the cleanup logic has a single entry point.

set -x -o pipefail

[ -f .env ] && . ./.env

resolve_ns() {
  local name="$1" fallback="$2" value
  eval "value=\${CYPRESS_${name}:-}"
  [ -n "${value}" ] || eval "value=\${${name}:-}"
  [ -n "${value}" ] || value="${fallback}"
  export "${name}=${value}"
  export "CYPRESS_${name}=${value}"
}
resolve_ns TEST_NS cy-test-ns
resolve_ns NAD_NS nad-test-ns
resolve_ns UDN_NS udn-test-ns
resolve_ns EMPTY_NS empty-test-ns
resolve_ns CUDN_NS cudn-test-ns
resolve_ns TOPO_NS topo-test-ns
resolve_ns LOCALNET_NS localnet-test-ns

gui=""
spec=""
flag_p=0
flag_w=0
while getopts gs:pw flag
do
  case "${flag}" in
    g) gui=1;;
    s) spec=${OPTARG};;
    p) flag_p=1;;
    w) flag_w=1;;
    \?) echo "unsupported flag"; exit 1;;
  esac
done

if [ -z "${spec-}" ]; then
  spec="ui-tests-cy/tests/all.cy.ts"
fi

case "${spec}" in
  ui-tests-cy/*) ;;
  *) spec="ui-tests-cy/${spec}" ;;
esac

BROWSER="${BRIDGE_E2E_BROWSER_NAME:=electron}"
NODE="node --max-old-space-size=4096 node_modules/.bin/cypress run"

run_spec() {
  ${NODE} --project ui-tests-cy --env openshift=true --browser "${BROWSER}" --spec "$1"
}

# Ad-hoc fixture runs: just do that one step and exit.
if [ $flag_p -eq 1 ]; then
  run_spec ui-tests-cy/tests/populate.cy.ts
  exit $?
fi
if [ $flag_w -eq 1 ]; then
  run_spec ui-tests-cy/tests/wipe-all.cy.ts
  exit $?
fi

mkdir -p ui-tests-cy/gui-test-screenshots

# Default flow: wipe, re-create, run main suite, wipe again.
run_spec ui-tests-cy/tests/wipe-all.cy.ts
run_spec ui-tests-cy/tests/populate.cy.ts

if [ -n "${gui}" ]; then
  node_modules/.bin/cypress open --project ui-tests-cy --env openshift=true --spec "$spec"
  exit 0
fi

run_spec "${spec}" 2>&1 | tee ui-tests-cy/gui-test-screenshots/build.log
test_exit_code=${PIPESTATUS[0]}
./csi-skip-shim.sh

npm run cypress-postreport || true

run_spec ui-tests-cy/tests/wipe-all.cy.ts

exit ${test_exit_code}
