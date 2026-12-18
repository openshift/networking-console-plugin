import React, { FC, useMemo } from 'react';

import {
  getGroupVersionKindForResource,
  K8sResourceCommon,
  ResourceLink,
} from '@openshift-console/dynamic-plugin-sdk';
import { Card, CardBody, CardTitle, Label, Stack, StackItem, Title } from '@patternfly/react-core';
import UnorderedList from '@utils/components/UnorderedList/UnorderedList';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import { getNNSInterfaces } from '@utils/resources/nmstate/NodeNetworkStates/selectors';
import { getName, getNamespace } from '@utils/resources/shared';
import {
  isNodeInterfaceSelected,
  useTopologyContext,
} from '@views/topology/context/TopologyContext';
import { generateDataModel } from '@views/topology/utils/dataTransformation/dataTransformation';
import { getResourceID } from '@views/topology/utils/dataTransformation/resourceUtils';

import { getNodeInterfacePath, getNodeInterfacePathKind } from './utils/nodeInterfaceDrawerUtils';
import { TopologyPathResource } from './types';

const NetworkPathTab: FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { t } = useNetworkingTranslation();
  const { resources, selectedNode } = useTopologyContext();

  const nodeInterfacePath = useMemo(() => {
    if (!resources || !selectedNode || !isNodeInterfaceSelected(selectedNode)) return null;

    const selectedInterface = selectedNode.resource;
    const nodeState = resources.nodeNetworkStates.find(
      (state) => getName(state) === selectedNode.nodeName,
    );

    if (!nodeState) return null;

    return {
      interfaces: getNodeInterfacePath(selectedInterface, getNNSInterfaces(nodeState)),
    };
  }, [resources, selectedNode]);

  const pathResources = useMemo<TopologyPathResource[]>(() => {
    if (!resources || !selectedNode || isNodeInterfaceSelected(selectedNode)) return [];

    const model = generateDataModel(resources);
    const resourceID = getResourceID(selectedNode.resource);
    const connectedIDs = model.edges
      .filter((edge) => edge.source === resourceID || edge.target === resourceID)
      .map((edge) => (edge.source === resourceID ? edge.target : edge.source));
    const connectedResources = model.nodes
      .filter((node) => connectedIDs.includes(node.id))
      .map((node) => ({ id: node.id, resource: node.data.resource as K8sResourceCommon }));

    return [{ id: resourceID, resource: selectedNode.resource }, ...connectedResources];
  }, [resources, selectedNode]);

  if (!selectedNode) return null;

  if (compact) {
    const connections = pathResources.slice(1);
    return connections.length ? (
      <UnorderedList className="pf-v6-u-mt-sm">
        {connections.map(({ id, resource }) => (
          <li key={id}>
            <ResourceLink
              groupVersionKind={getGroupVersionKindForResource(resource)}
              name={getName(resource)}
              namespace={getNamespace(resource)}
            />
          </li>
        ))}
      </UnorderedList>
    ) : (
      <p className="pf-v6-u-mt-sm">{t('No resources found')}</p>
    );
  }

  if (isNodeInterfaceSelected(selectedNode)) {
    if (!nodeInterfacePath) return null;

    const connectedInterfaceNames = nodeInterfacePath.interfaces
      .slice(1)
      .map((iface) => iface.name);

    return (
      <Stack className="pf-v6-u-mt-md" hasGutter>
        <StackItem>
          <p className="pf-v6-u-my-0">
            {t('Resources directly connected to {{resource}}.', {
              resource: selectedNode.resource.name,
            })}
          </p>
        </StackItem>
        <StackItem>
          <Card isCompact variant="secondary">
            <CardTitle component="h3">{t('Connected resources')}</CardTitle>
            <CardBody>{connectedInterfaceNames.join(', ') || '-'}</CardBody>
          </Card>
        </StackItem>
        <StackItem>
          <Title headingLevel="h3" size="md">
            {t('Connected components')}
          </Title>
        </StackItem>
        {nodeInterfacePath.interfaces.map((iface, index) => (
          <StackItem key={iface.name}>
            <Card isCompact>
              <CardBody>
                <Stack>
                  <StackItem>
                    <Label color={index === 0 ? 'blue' : 'grey'} isCompact>
                      {index === 0 ? t('Selected') : t('Connected')}
                    </Label>
                  </StackItem>
                  <StackItem>{getNodeInterfacePathKind(iface, t)}</StackItem>
                  <StackItem>
                    <strong>{iface.name}</strong>
                  </StackItem>
                </Stack>
              </CardBody>
            </Card>
          </StackItem>
        ))}
      </Stack>
    );
  }

  const connectedResourceNames = pathResources.slice(1).map(({ resource }) => getName(resource));

  return (
    <Stack className="pf-v6-u-mt-md" hasGutter>
      <StackItem>
        <p className="pf-v6-u-my-0">
          {t('Resources directly connected to {{resource}}.', {
            resource: getName(selectedNode.resource),
          })}
        </p>
      </StackItem>
      <StackItem>
        <Card isCompact variant="secondary">
          <CardTitle component="h3">{t('Connected resources')}</CardTitle>
          <CardBody>{connectedResourceNames.join(', ') || '-'}</CardBody>
        </Card>
      </StackItem>
      <StackItem>
        <Stack hasGutter>
          <StackItem>
            <Title headingLevel="h3" size="md">
              {t('Connected components')}
            </Title>
          </StackItem>
          {pathResources.map(({ id, resource }, index) => (
            <StackItem key={id}>
              <Card isCompact>
                <CardBody>
                  <Stack>
                    <StackItem>
                      <Label color={index === 0 ? 'blue' : 'grey'} isCompact>
                        {index === 0 ? t('Selected') : t('Connected')}
                      </Label>
                    </StackItem>
                    <StackItem>{resource.kind}</StackItem>
                    <StackItem>
                      <ResourceLink
                        groupVersionKind={getGroupVersionKindForResource(resource)}
                        name={getName(resource)}
                        namespace={getNamespace(resource)}
                      />
                    </StackItem>
                  </Stack>
                </CardBody>
              </Card>
            </StackItem>
          ))}
        </Stack>
      </StackItem>
    </Stack>
  );
};

export default NetworkPathTab;
