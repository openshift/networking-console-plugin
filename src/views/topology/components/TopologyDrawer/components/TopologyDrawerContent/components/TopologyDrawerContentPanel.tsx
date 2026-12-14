import React, { FC } from 'react';

import { IoK8sApiCoreV1Node } from '@kubevirt-ui-ext/kubevirt-api/kubernetes';
import { NodeNetworkConfigurationInterface } from '@kubevirt-ui-ext/kubevirt-api/nmstate';
import { K8sResourceCommon, useK8sWatchResource } from '@openshift-console/dynamic-plugin-sdk';
import {
  DrawerActions,
  DrawerCloseButton,
  DrawerHead,
  DrawerPanelContent,
} from '@patternfly/react-core';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import { NodeModelGroupVersionKind } from '@utils/models';
import { getName, getNamespace, getUID } from '@utils/resources/shared';
import DetailsTab from '@views/topology/components/TopologyDrawer/components/TopologyDrawerContent/components/TopologyDrawerTabs/DetailsTab';
import NetworkPathTab from '@views/topology/components/TopologyDrawer/components/TopologyDrawerContent/components/TopologyDrawerTabs/NetworkPathTab';
import ResourcesTab from '@views/topology/components/TopologyDrawer/components/TopologyDrawerContent/components/TopologyDrawerTabs/ResourcesTab';
import TopologyDrawerTabs from '@views/topology/components/TopologyDrawer/TopologyDrawerTabs';
import { isTopologyDrawerFallbackResource } from '@views/topology/components/TopologyDrawer/utils/drawerUtils';
import { useTopologyContext } from '@views/topology/context/TopologyContext';
import { ResourceType } from '@views/topology/utils/constants';
import { type NetworkingScope, networkTrafficNames } from '@views/topology/utils/integration';

import TopologyDrawerActions from '../../TopologyDrawerActions/TopologyDrawerActions';

import TopologyDrawerConfigurationAlerts from './TopologyDrawerConfigurationAlerts';
import TopologyDrawerContentHeader from './TopologyDrawerContentHeader';

import './TopologyDrawerContentPanel.scss';

type TopologyDrawerContentPanelProps = {
  onClose: () => void;
  resource: K8sResourceCommon;
  resourceType: ResourceType;
};

const TopologyDrawerContentPanel: FC<TopologyDrawerContentPanelProps> = ({
  onClose,
  resource,
  resourceType,
}) => {
  const { t } = useNetworkingTranslation();
  const { selectedNode } = useTopologyContext();
  const resourceUID =
    getUID(resource) ?? (resource as unknown as NodeNetworkConfigurationInterface).name;
  const isNodeInterface = resourceType === ResourceType.NodeInterface;
  const namespace = getNamespace(resource) || undefined;
  const owner = selectedNode?.owner;
  const nodeName = selectedNode?.nodeName;
  const [node] = useK8sWatchResource<IoK8sApiCoreV1Node>(
    isNodeInterface && nodeName
      ? { groupVersionKind: NodeModelGroupVersionKind, name: nodeName }
      : null,
  );
  const [replicaSet, replicaSetLoaded] = useK8sWatchResource<K8sResourceCommon>(
    owner?.kind === 'ReplicaSet' && namespace
      ? {
          groupVersionKind: { group: 'apps', kind: 'ReplicaSet', version: 'v1' },
          name: owner.name,
          namespace,
        }
      : null,
  );
  const deployment =
    owner?.kind === 'ReplicaSet' &&
    replicaSet?.metadata?.name === owner.name &&
    replicaSet.metadata?.namespace === namespace
      ? replicaSet.metadata.ownerReferences?.find(
          (reference) => reference.controller && reference.kind === 'Deployment',
        )
      : undefined;
  const identity = deployment ?? owner;
  const name = isNodeInterface
    ? (resource as unknown as NodeNetworkConfigurationInterface).name
    : (identity?.name ?? getName(resource));
  const agentIPs =
    nodeName && node?.metadata?.name === nodeName
      ? node.status?.addresses
          ?.filter(({ type }) => type === 'InternalIP')
          .map(({ address }) => address)
      : undefined;
  const scope: NetworkingScope | undefined =
    name && (owner?.kind !== 'ReplicaSet' || replicaSetLoaded)
      ? {
          agentIPs,
          namespace,
          networkNames:
            resourceType === ResourceType.NetworkAttachmentDefinition && namespace
              ? networkTrafficNames(`${namespace}/${name}`, resource)
              : undefined,
          resource: { kind: identity?.kind ?? resourceType, name, namespace },
        }
      : undefined;
  const isFallbackResource = isTopologyDrawerFallbackResource(resourceType);

  return (
    <DrawerPanelContent className="topology-drawer__panel" isResizable minSize="400px">
      <DrawerHead>
        <TopologyDrawerContentHeader />
        <DrawerActions>
          <TopologyDrawerActions />
          <DrawerCloseButton onClick={onClose} />
        </DrawerActions>
      </DrawerHead>
      <TopologyDrawerConfigurationAlerts />
      <TopologyDrawerTabs
        scope={scope}
        selectionKey={JSON.stringify([resourceUID, owner?.name, nodeName])}
        tabs={[
          { content: <DetailsTab />, id: 'details', title: t('Details') },
          ...(!isFallbackResource
            ? [
                { content: <NetworkPathTab />, id: 'network-path', title: t('Network path') },
                {
                  content: <ResourcesTab />,
                  disabled: isNodeInterface,
                  id: 'resources',
                  title: t('Resources'),
                },
              ]
            : []),
        ]}
      />
    </DrawerPanelContent>
  );
};

export default TopologyDrawerContentPanel;
