import { ResourceType } from '@views/topology/utils/constants';

const DEDICATED_DRAWER_RESOURCE_TYPES = new Set<ResourceType>([
  ResourceType.ClusterUserDefinedNetwork,
  ResourceType.NetworkAttachmentDefinition,
  ResourceType.NodeInterface,
  ResourceType.Pod,
  ResourceType.UserDefinedNetwork,
  ResourceType.VirtualMachine,
]);

export const isTopologyDrawerFallbackResource = (resourceType: ResourceType): boolean =>
  !DEDICATED_DRAWER_RESOURCE_TYPES.has(resourceType);
