import { V1Interface, V1Network } from '@kubevirt-ui-ext/kubevirt-api/kubevirt';
import { K8sResourceKind } from '@openshift-console/dynamic-plugin-sdk';

export const RESOURCE_NAME_ANNOTATION = 'k8s.v1.cni.cncf.io/resourceName';

export type NetworkAttachmentDefinitionAnnotations = {
  description?: string;
  [RESOURCE_NAME_ANNOTATION]?: string;
};

export type IPAMConfig = {
  dataDir?: string;
  subnet?: string;
  type?: string;
};

export type NetworkAttachmentDefinitionPlugin = {
  [key: string]: any;
};

export type NetworkAttachmentDefinitionConfig = {
  bridge?: string;
  cniVersion: string;
  disableContainerInterface?: boolean;
  excludeSubnets?: string;
  ipam?: IPAMConfig;
  isGateway?: true;
  macspoofchk?: boolean;
  mtu?: number;
  name: string;
  netAttachDefName?: string;
  physicalNetworkName?: string;
  plugins?: NetworkAttachmentDefinitionPlugin[];
  portIsolation?: boolean;
  preserveDefaultVlan?: boolean;
  role?: string;
  subnets?: string;
  topology?: string;
  type?: string;
  vlan?: number;
  vlanID?: number;
};

// The config is a JSON object with the NetworkAttachmentDefinitionConfig type stored as a string
export type NetworkAttachmentDefinitionSpec = {
  config: string;
};

export type NetworkAttachmentDefinitionKind = {
  spec?: NetworkAttachmentDefinitionSpec;
} & K8sResourceKind;

export type MultusNetworkReference = {
  interface?: string;
  name?: string;
  namespace?: string;
};

export type NADNetworkPair = {
  iface: V1Interface;
  ifaceIndex: number;
  network: V1Network;
  networkIndex: number;
};
