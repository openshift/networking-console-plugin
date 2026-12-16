#!/bin/bash
#
# Clean up test resources created during E2E runs.
# Uses shared test namespaces from the environment.
#
set -x +e

TEST_NS="${TEST_NS:-cy-test-ns}"
NAD_NS="${NAD_NS:-nad-test-ns}"
UDN_NS="${UDN_NS:-udn-test-ns}"
EMPTY_NS="${EMPTY_NS:-empty-test-ns}"
CUDN_NS="${CUDN_NS:-cudn-test-ns}"
TOPO_NS="${TOPO_NS:-topo-test-ns}"
LOCALNET_NS="${LOCALNET_NS:-localnet-test-ns}"

for ns in "${TEST_NS}" "${NAD_NS}" "${UDN_NS}" "${EMPTY_NS}" "${CUDN_NS}" "${TOPO_NS}" "${LOCALNET_NS}"; do
  [ -z "${ns}" ] && continue
  for kind in net-attach-def pod service route ingress networkpolicy multi-networkpolicy; do
    oc delete --ignore-not-found=true -n "${ns}" "${kind}" --all --wait=false
  done
done

oc delete --ignore-not-found=true ClusterUserDefinedNetwork\
  test-cudn-nad test-cudn-topo test-cudn-localnet cluster-udn cluster-cudn-test --wait=false
oc delete --ignore-not-found=true -n "${UDN_NS}" UserDefinedNetwork --all --wait=false
oc delete --ignore-not-found=true nncp -l app.kubernetes.io/managed-by=networking-console-plugin-test --wait=false

echo "Cleanup done."
