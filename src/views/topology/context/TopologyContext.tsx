import React, { createContext, FC, PropsWithChildren, useContext, useMemo, useState } from 'react';

import { NodeNetworkConfigurationInterface } from '@kubevirt-ui-ext/kubevirt-api/nmstate';
import { K8sResourceCommon } from '@openshift-console/dynamic-plugin-sdk';
import { Node } from '@patternfly/react-topology';
import { ALL_NAMESPACES_KEY } from '@utils/constants';
import { NetworkTopologyResources } from '@views/topology/hooks/useNetworkTopologyResources';
import { DisplayOptionsState } from '@views/topology/types';
import {
  DEFAULT_DISPLAY_OPTIONS,
  ResourceType,
  TopologyViewTypes,
} from '@views/topology/utils/constants';

export type SelectedNodeData = {
  isDerivedFromPolicy?: boolean;
  nodeName?: string;
  owner?: { kind: string; name: string };
  resource: K8sResourceCommon;
  resourceType: ResourceType;
};

export const isNodeInterfaceSelected = (
  selectedNode: SelectedNodeData,
): selectedNode is { resource: NodeNetworkConfigurationInterface } & SelectedNodeData =>
  selectedNode.resourceType === ResourceType.NodeInterface;

type TopologyContextType = {
  activeNamespace: string;
  displayOptions: DisplayOptionsState;
  nmstateAvailable: boolean;
  onSelectNode: (node: Node | null) => void;
  resources: NetworkTopologyResources | undefined;
  resourcesLoaded: boolean;
  selectedNode: null | SelectedNodeData;
  setDisplayOptions: (options: DisplayOptionsState) => void;
};

const TopologyContext = createContext<TopologyContextType>({
  activeNamespace: ALL_NAMESPACES_KEY,
  displayOptions: DEFAULT_DISPLAY_OPTIONS,
  nmstateAvailable: false,
  onSelectNode: () => {},
  resources: undefined,
  resourcesLoaded: false,
  selectedNode: null,
  setDisplayOptions: () => {},
});

type TopologyContextProviderProps = {
  activeNamespace: string;
  nmstateAvailable: boolean;
  resources: NetworkTopologyResources | undefined;
  resourcesLoaded: boolean;
  selectedResource?: SelectedNodeData;
};

export const TopologyContextProvider: FC<PropsWithChildren<TopologyContextProviderProps>> = ({
  activeNamespace,
  children,
  nmstateAvailable,
  resources,
  resourcesLoaded,
  selectedResource,
}) => {
  const [displayOptions, setDisplayOptions] =
    useState<DisplayOptionsState>(DEFAULT_DISPLAY_OPTIONS);
  const [selectedNode, setSelectedNode] = useState<null | SelectedNodeData>(null);

  const onSelectNode = (node: Node | null) => {
    if (!node) {
      setSelectedNode(null);
      return;
    }

    const data = node.getData();
    if (data?.resource && data?.resourceType) {
      const [ownerKind, ownerName] =
        data.scope === TopologyViewTypes.owner ? (data.scopeKey?.split('/') ?? []) : [];
      setSelectedNode({
        isDerivedFromPolicy: data.isDerivedFromPolicy,
        nodeName: data.nodeName,
        owner: ownerKind && ownerName ? { kind: ownerKind, name: ownerName } : undefined,
        resource: data.resource,
        resourceType: data.resourceType,
      });
    }
  };

  const value = useMemo(
    () => ({
      activeNamespace,
      displayOptions,
      nmstateAvailable,
      onSelectNode,
      resources,
      resourcesLoaded,
      selectedNode: selectedResource ?? selectedNode,
      setDisplayOptions,
    }),
    [
      activeNamespace,
      displayOptions,
      nmstateAvailable,
      resources,
      resourcesLoaded,
      selectedNode,
      selectedResource,
    ],
  );

  return <TopologyContext.Provider value={value}>{children}</TopologyContext.Provider>;
};

export const useTopologyContext = (): TopologyContextType => {
  const contextData = useContext(TopologyContext);
  return contextData;
};
