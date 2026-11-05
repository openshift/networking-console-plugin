#!/usr/bin/env bash

# Setup test namespaces (create if they don't exist)
# Sources .env for namespace names

source .env 2>/dev/null || true
TEST_NS="${TEST_NS:-cy-test-ns}"
NAD_NS="${NAD_NS:-nad-test-ns}"
UDN_NS="${UDN_NS:-udn-test-ns}"
EMPTY_NS="${EMPTY_NS:-empty-test-ns}"
CUDN_NS="${CUDN_NS:-cudn-test-ns}"
TOPO_NS="${TOPO_NS:-topo-test-ns}"
LOCALNET_NS="${LOCALNET_NS:-localnet-test-ns}"
UDN_LABEL="k8s.ovn.org/primary-user-defined-network"
CUDN_LABEL="e2e.networking-console-plugin/cudn"
CUDN_31_LABEL="e2e.networking-console-plugin/cudn-31"
LOCALNET_LABEL="e2e.networking-console-plugin/localnet"

ensure_ns() {
  local name="$1"
  shift
  if oc get namespace "${name}" &>/dev/null; then
    echo "Namespace ${name} already exists."
    return 0
  fi
  if [ "$#" -eq 0 ]; then
    oc create namespace "${name}"
    return 0
  fi
  {
    echo "apiVersion: v1"
    echo "kind: Namespace"
    echo "metadata:"
    echo "  name: ${name}"
    echo "  labels:"
    for pair in "$@"; do
      echo "    ${pair}"
    done
  } | oc create -f -
}

# Namespaces that host a Primary UserDefinedNetwork must carry UDN_LABEL at
# creation time: the admission policy refuses to add it later, so a reused
# namespace without it silently breaks UDN/CUDN fixtures. These namespaces hold
# disposable test fixtures, so recreate them instead of failing.
ensure_primary_udn_ns() {
  local name="$1"
  shift
  if oc get namespace "${name}" &>/dev/null; then
    if ! oc get namespace "${name}" -o jsonpath='{.metadata.labels}' | grep -q "${UDN_LABEL}"; then
      echo "Namespace ${name} exists without ${UDN_LABEL}; recreating (fixtures are disposable)..."
      oc delete namespace "${name}" --wait=true --timeout=180s >/dev/null 2>&1 || true
      oc wait --for=delete "namespace/${name}" --timeout=180s 2>/dev/null || true
      ensure_ns "${name}" "$@"
      return 0
    fi
    echo "Namespace ${name} exists with the primary-UDN label."
    return 0
  fi
  ensure_ns "${name}" "$@"
}

setup () {
  echo "Setting up test namespaces..."
  ensure_ns "${TEST_NS}"
  ensure_ns "${NAD_NS}"
  ensure_ns "${EMPTY_NS}"

  ensure_primary_udn_ns "${UDN_NS}" "${UDN_LABEL}: \"\""
  ensure_primary_udn_ns "${CUDN_NS}" \
    "${UDN_LABEL}: \"\"" \
    "${CUDN_LABEL}: member" \
    "${CUDN_31_LABEL}: member"
  ensure_primary_udn_ns "${TOPO_NS}" \
    "${UDN_LABEL}: \"\"" \
    "${CUDN_LABEL}: member"
  ensure_ns "${LOCALNET_NS}" "${LOCALNET_LABEL}: member"

  # Reused namespaces may predate the membership labels; CUDN and Localnet
  # selection is label based, so enforce them on every run.
  oc label namespace "${CUDN_NS}" "${UDN_LABEL}=" "${CUDN_LABEL}=member" "${CUDN_31_LABEL}=member" --overwrite >/dev/null
  oc label namespace "${TOPO_NS}" "${UDN_LABEL}=" "${CUDN_LABEL}=member" --overwrite >/dev/null
  oc label namespace "${LOCALNET_NS}" "${LOCALNET_LABEL}=member" --overwrite >/dev/null
  echo "Setup done."
}
