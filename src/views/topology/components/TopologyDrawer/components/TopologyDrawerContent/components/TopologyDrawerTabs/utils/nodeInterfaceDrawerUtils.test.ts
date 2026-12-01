import { describe, expect, it } from '@jest/globals';
import {
  InterfaceType,
  NodeNetworkConfigurationInterface,
} from '@kubevirt-ui-ext/kubevirt-api/nmstate';

import {
  getNodeInterfaceKind,
  getNodeInterfacePath,
  getNodeInterfacePathKind,
} from './nodeInterfaceDrawerUtils';

const t = ((key: string) => key) as never;

const physicalInterface: NodeNetworkConfigurationInterface = {
  name: 'ens5',
  state: 'up',
  type: InterfaceType.ETHERNET,
};

const bridgeInterface: NodeNetworkConfigurationInterface = {
  bridge: { port: [{ name: 'ens5' }] },
  name: 'br-ex',
  state: 'up',
  type: InterfaceType.LINUX_BRIDGE,
};

const vrfInterface = {
  name: 'mp1-udn-vrf',
  state: 'up',
  type: InterfaceType.VRF,
  vrf: { port: ['ovn-k8s-mp1'] },
} as NodeNetworkConfigurationInterface;

const managementPort: NodeNetworkConfigurationInterface = {
  name: 'ovn-k8s-mp1',
  state: 'up',
  type: InterfaceType.OVS_INTERFACE,
};

describe('nodeInterfaceDrawerUtils', () => {
  it('builds a path from a member interface to its bridge', () => {
    expect(getNodeInterfacePath(physicalInterface, [physicalInterface, bridgeInterface])).toEqual([
      physicalInterface,
      bridgeInterface,
    ]);
  });

  it('builds a path from a VRF port to its VRF interface', () => {
    expect(getNodeInterfacePath(managementPort, [managementPort, vrfInterface])).toEqual([
      managementPort,
      vrfInterface,
    ]);
  });

  it('uses the appropriate detail and network-path labels', () => {
    expect(getNodeInterfaceKind(physicalInterface, t)).toBe('Interface');
    expect(getNodeInterfacePathKind(physicalInterface, t)).toBe('Physical NIC');
    expect(getNodeInterfaceKind(bridgeInterface, t)).toBe('Bridge');
  });
});
