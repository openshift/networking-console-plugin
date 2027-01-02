import { NadData } from '../types/nad';

export const bridge = 'br0';

export const NAD_BRIDGE_YAML: NadData = {
  bridge: 'br-yaml',
  description: 'bridge nad created from the YAML view',
  name: 'network-bridge-yaml',
  type: 'Bridge',
};

export const NAD_BRIDGE: NadData = {
  bridge: bridge,
  description: 'bridge nad',
  macSpoof: true,
  name: 'network-bridge-form',
  type: 'Bridge',
  vlan: '100',
};

export const NAD_BRIDGE_PORT_ISOLATION: NadData = {
  bridge: bridge,
  description: 'bridge nad with port isolation',
  macSpoof: true,
  name: 'network-bridge-port-isolation-form',
  portIsolation: true,
  type: 'Bridge',
  vlan: '100',
};

export const NAD_OVN: NadData = {
  description: 'ovn nad',
  name: 'network-ovn-form',
  type: 'OVN',
  vlan: '200',
};

export const NAD_BRIDGE_PORT_ISOLATION_YAML: NadData = {
  bridge: bridge,
  description: 'bridge nad with port isolation created from the YAML view',
  macSpoof: true,
  name: 'network-bridge-port-isolation-yaml',
  portIsolation: true,
  type: 'Bridge',
  vlan: '100',
};

export const NAD_OVN_YAML: NadData = {
  description: 'ovn nad created from the YAML view',
  name: 'network-ovn-yaml',
  type: 'OVN',
  vlan: '200',
};

export const NAD_LOCALNET_YAML: NadData = {
  bridge: bridge,
  description: 'localnet nad created from the YAML view',
  mtu: '1500',
  name: 'network-localnet-yaml',
  type: 'Localnet',
  vlan: '300',
};

export const NAD_SRIOV: NadData = {
  description: 'sriov nad',
  name: 'network-sriov-form',
  resourceName: 'sriov_nics',
  type: 'SRIOV',
};

export const NAD_SRIOV_YAML: NadData = {
  description: 'sriov nad created from the YAML view',
  name: 'network-sriov-yaml',
  resourceName: 'sriov_nics',
  type: 'SRIOV',
};

export const NAD_LOCALNET: NadData = {
  bridge: bridge,
  description: 'localnet nad',
  mtu: '1500',
  name: 'network-localnet-form',
  physical: 'physnet',
  type: 'Localnet',
  vlan: '300',
};
