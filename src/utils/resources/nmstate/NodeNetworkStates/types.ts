import {
  NodeNetworkConfigurationInterface,
  OVNBridgeMapping,
} from '@kubevirt-ui-ext/kubevirt-api/nmstate';
import { K8sResourceKind } from '@openshift-console/dynamic-plugin-sdk';

export type NodeNetworkStateWithBridgeMappings = {
  status?: { currentState?: { ovn?: { 'bridge-mappings'?: OVNBridgeMapping[] } } };
} & K8sResourceKind;

export type NodeNetworkConfigurationInterfaceWithVRF = {
  vrf?: { port?: string[] };
} & NodeNetworkConfigurationInterface;
