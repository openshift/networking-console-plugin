#!/usr/bin/env bash

set -x -o pipefail

# Resolve each test namespace once, before the setup/cleanup scripts run:
# explicit CYPRESS_<NAME> wins, then <NAME> from the environment or .env, then
# the default. Both forms are exported so setup.sh and plugins/index.ts agree.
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

source ./cleanup.sh
source ./setup.sh

while getopts g:s: flag
do
  case "${flag}" in
    g) gui=${OPTARG};;
    s) spec=${OPTARG};;
  esac
done

if [ -z "${spec-}" ]; then
  spec="tests/all.cy.ts"
fi

cleanup
setup

mkdir -p ui-tests-cy/gui-test-screenshots

if [ -n "${gui-}" ]; then
  node_modules/.bin/cypress open --project ui-tests-cy --env openshift=true --spec "$spec"
else
  node --max-old-space-size=4096 node_modules/.bin/cypress run --project ui-tests-cy --env openshift=true --browser "${BRIDGE_E2E_BROWSER_NAME:=electron}" --spec "$spec" | tee ui-tests-cy/gui-test-screenshots/build.log
  test_exit_code=${PIPESTATUS[0]}
  # Always post-report (incl. junit compat copy for CNV Jenkinsfile-v1 ARTIFACTS_DIR)
  # so Jenkins can publish results even when some specs fail.
  npm run cypress-postreport || true

  if [ ${test_exit_code} -eq 0 ]; then
    cleanup
  fi

  exit ${test_exit_code}
fi
