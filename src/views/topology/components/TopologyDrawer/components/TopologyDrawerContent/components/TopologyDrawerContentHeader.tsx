import React, { FC } from 'react';

import { NodeNetworkConfigurationInterface } from '@kubevirt-ui-ext/kubevirt-api/nmstate';
import {
  getGroupVersionKindForResource,
  ResourceLink,
} from '@openshift-console/dynamic-plugin-sdk';
import { Title } from '@patternfly/react-core';
import { getName, getNamespace } from '@utils/resources/shared';
import {
  isNodeInterfaceSelected,
  useTopologyContext,
} from '@views/topology/context/TopologyContext';

const TopologyDrawerContentHeader: FC = () => {
  const { selectedNode } = useTopologyContext();

  if (!selectedNode) return null;

  const { resource } = selectedNode;

  if (isNodeInterfaceSelected(selectedNode)) {
    return (
      <Title headingLevel="h2" size="xl">
        {(resource as unknown as NodeNetworkConfigurationInterface).name}
      </Title>
    );
  }

  return (
    <Title headingLevel="h2" size="xl">
      <ResourceLink
        groupVersionKind={getGroupVersionKindForResource(resource)}
        name={getName(resource)}
        namespace={getNamespace(resource)}
      />
    </Title>
  );
};

export default TopologyDrawerContentHeader;
