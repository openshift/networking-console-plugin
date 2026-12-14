import type { ComponentType } from 'react';

import type { CodeRef, Extension } from '@openshift-console/dynamic-plugin-sdk/lib/types';

import { getScopeNamespace, type NetworkingScope } from './integrationScope';

export const TOPOLOGY_CARD = 'networking.topology/card';
export const LEGACY_OBSERVABILITY_CARD = 'netobserv.topology/observability-card';
export const CONFIGURATION_PANEL = 'networking.topology/configuration-panel';
export const TOPOLOGY_TAB = 'networking.topology/tab';
export const TOPOLOGY_LINKS = 'networking-console-plugin.topology-links';
export const NETOBSERV_LINKS = 'netobserv-plugin.networking-links';

export const CONFIGURATION_RESOURCE_KINDS = [
  'Pod',
  'VirtualMachine',
  'VirtualMachineInstance',
  'NetworkAttachmentDefinition',
  'UserDefinedNetwork',
  'ClusterUserDefinedNetwork',
] as const;

type TopologyContribution = {
  component: CodeRef<ComponentType<NetworkingScope>>;
  id: string;
  kinds?: string[];
  requiresNamespace?: boolean;
};

export type ObservabilityCard = Extension<
  typeof LEGACY_OBSERVABILITY_CARD | typeof TOPOLOGY_CARD,
  { showOnResourceDetails?: boolean } & TopologyContribution
>;

export type TopologyTab = Extension<typeof TOPOLOGY_TAB, { title: string } & TopologyContribution>;

export const matchesTopologyScope = (
  scope: NetworkingScope,
  { kinds, requiresNamespace }: Pick<TopologyContribution, 'kinds' | 'requiresNamespace'>,
): boolean =>
  (!kinds || Boolean(scope.resource && kinds.includes(scope.resource.kind))) &&
  (!requiresNamespace || Boolean(getScopeNamespace(scope)));

export type ConfigurationPanel = Extension<
  typeof CONFIGURATION_PANEL,
  {
    component: CodeRef<ComponentType<NetworkingScope>>;
    kinds: string[];
    supportsNamespace?: boolean;
  }
>;
