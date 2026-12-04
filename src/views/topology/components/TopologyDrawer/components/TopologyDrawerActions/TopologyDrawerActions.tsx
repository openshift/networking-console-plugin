import React, { FC } from 'react';

import { K8sResourceCommon } from '@openshift-console/dynamic-plugin-sdk';
import { NetworkAttachmentDefinitionKind } from '@utils/resources/nads/types';
import { ClusterUserDefinedNetworkKind, UserDefinedNetworkKind } from '@utils/resources/udns/types';
import NADsActions from '@views/nads/actions/NADActions';
import { isTopologyDrawerFallbackResource } from '@views/topology/components/TopologyDrawer/utils/drawerUtils';
import { useTopologyContext } from '@views/topology/context/TopologyContext';
import { ResourceType } from '@views/topology/utils/constants';
import UDNActions from '@views/udns/actions/UDNActions';

import DefaultTopologyDrawerActions from './DefaultTopologyDrawerActions';

const TopologyDrawerActions: FC = () => {
  const { selectedNode } = useTopologyContext();

  if (!selectedNode) return null;
  if (isTopologyDrawerFallbackResource(selectedNode.resourceType)) return null;

  switch (selectedNode.resourceType) {
    case ResourceType.NodeInterface:
      return null;
    case ResourceType.NetworkAttachmentDefinition:
      return (
        <NADsActions
          includeOpenDetails
          isKebabToggle={false}
          obj={selectedNode.resource as NetworkAttachmentDefinitionKind}
        />
      );
    case ResourceType.UserDefinedNetwork:
    case ResourceType.ClusterUserDefinedNetwork:
      return (
        <UDNActions
          includeOpenDetails
          isKebabToggle={false}
          obj={selectedNode.resource as ClusterUserDefinedNetworkKind | UserDefinedNetworkKind}
        />
      );
    default:
      return (
        <DefaultTopologyDrawerActions
          resource={selectedNode.resource as K8sResourceCommon}
          resourceType={selectedNode.resourceType}
        />
      );
  }
};

export default TopologyDrawerActions;
