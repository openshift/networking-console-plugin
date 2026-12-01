import { TFunction } from 'i18next';

import { NodeNetworkConfigurationInterface } from '@kubevirt-ui-ext/kubevirt-api/nmstate';
import { LINK_AGGREGATION } from '@utils/resources/nmstate/NodeNetworkStates/constants';
import { getVRFPorts } from '@utils/resources/nmstate/NodeNetworkStates/selectors';

const NODE_INTERFACE_LABEL = {
  BOND: 'Bond',
  BRIDGE: 'Bridge',
  INTERFACE: 'Interface',
  NETWORK_INTERFACE: 'Network interface',
  NIC: 'NIC',
  PHYSICAL_NIC: 'Physical NIC',
  VLAN: 'VLAN',
  VLAN_INTERFACE: 'VLAN interface',
  VRF: 'VRF',
  VRF_INTERFACE: 'VRF interface',
} as const;

export const getNodeInterfaceKind = (
  iface: NodeNetworkConfigurationInterface,
  t: TFunction,
): string => {
  if (iface.bridge || iface.type === 'ovs-bridge' || iface.type === 'linux-bridge') {
    return t(NODE_INTERFACE_LABEL.BRIDGE);
  }
  if (iface.type === 'ethernet') return t(NODE_INTERFACE_LABEL.INTERFACE);
  if (iface.type === 'bond') return t(NODE_INTERFACE_LABEL.BOND);
  if (iface.type === 'vlan') return t(NODE_INTERFACE_LABEL.VLAN_INTERFACE);
  if (iface.type === 'vrf') return t(NODE_INTERFACE_LABEL.VRF_INTERFACE);
  return t(NODE_INTERFACE_LABEL.NETWORK_INTERFACE);
};

export const getNodeInterfacePathKind = (
  iface: NodeNetworkConfigurationInterface,
  t: TFunction,
): string =>
  iface.type === 'ethernet' ? t(NODE_INTERFACE_LABEL.PHYSICAL_NIC) : getNodeInterfaceKind(iface, t);

export const getNodeInterfaceHostRole = (
  iface: NodeNetworkConfigurationInterface,
  t: TFunction,
): string => {
  if (iface.bridge) return t(NODE_INTERFACE_LABEL.BRIDGE);
  if (iface.type === 'ethernet') return t(NODE_INTERFACE_LABEL.NIC);
  if (iface.type === 'bond') return t(NODE_INTERFACE_LABEL.BOND);
  if (iface.type === 'vlan') return t(NODE_INTERFACE_LABEL.VLAN);
  if (iface.type === 'vrf') return t(NODE_INTERFACE_LABEL.VRF);
  return t(NODE_INTERFACE_LABEL.NETWORK_INTERFACE);
};

const getParentInterfaces = (
  interfaces: NodeNetworkConfigurationInterface[],
  interfaceName: string,
): NodeNetworkConfigurationInterface[] =>
  interfaces.filter(
    (iface) =>
      iface.bridge?.port?.some((port) => port.name === interfaceName) ||
      iface[LINK_AGGREGATION]?.port?.includes(interfaceName) ||
      getVRFPorts(iface).includes(interfaceName) ||
      iface.vlan?.['base-iface'] === interfaceName,
  );

export const getNodeInterfacePath = (
  selectedInterface: NodeNetworkConfigurationInterface,
  interfaces: NodeNetworkConfigurationInterface[],
): NodeNetworkConfigurationInterface[] => {
  const path = [selectedInterface];
  const visited = new Set([selectedInterface.name]);
  let current = selectedInterface;

  while (current) {
    const parent = getParentInterfaces(interfaces, current.name).find(
      (iface) => !visited.has(iface.name),
    );

    if (!parent) break;

    path.push(parent);
    visited.add(parent.name);
    current = parent;
  }

  return path;
};
