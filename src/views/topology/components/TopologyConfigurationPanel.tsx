import React, { FC } from 'react';

import {
  modelToGroupVersionKind,
  NetworkAttachmentDefinitionModel,
  PodModel,
  VirtualMachineModel,
} from '@kubevirt-ui-ext/kubevirt-api/console';
import {
  K8sModel,
  K8sResourceCommon,
  ResourceLink,
  useFlag,
  useK8sWatchResource,
} from '@openshift-console/dynamic-plugin-sdk';
import { Stack, StackItem, Title } from '@patternfly/react-core';
import StatusBox from '@utils/components/StatusBox/StatusBox';
import { ALL_NAMESPACES_KEY } from '@utils/constants';
import { FLAG_NMSTATE_CRDS } from '@utils/flags/consts';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import { ClusterUserDefinedNetworkModel, UserDefinedNetworkModel } from '@utils/models';
import NamespaceTopologyConfiguration from '@views/topology/components/NamespaceTopologyConfiguration';
import TopologyDrawerConfigurationAlerts from '@views/topology/components/TopologyDrawer/components/TopologyDrawerContent/components/TopologyDrawerConfigurationAlerts';
import NetworkPathTab from '@views/topology/components/TopologyDrawer/components/TopologyDrawerContent/components/TopologyDrawerTabs/NetworkPathTab';
import ResourcesTab from '@views/topology/components/TopologyDrawer/components/TopologyDrawerContent/components/TopologyDrawerTabs/ResourcesTab';
import { TopologyContextProvider } from '@views/topology/context/TopologyContext';
import useNetworkTopologyResources from '@views/topology/hooks/useNetworkTopologyResources';
import { ResourceType } from '@views/topology/utils/constants';
import {
  getScopeNamespace,
  type NetworkingScope,
  type ResourceIdentity,
} from '@views/topology/utils/integration';
import { CONFIGURATION_RESOURCE_KINDS } from '@views/topology/utils/integrationExtensions';

type SupportedResourceType = Extract<ResourceType, (typeof CONFIGURATION_RESOURCE_KINDS)[number]>;
const configurationResourceModels: Record<SupportedResourceType, K8sModel> = {
  ClusterUserDefinedNetwork: ClusterUserDefinedNetworkModel,
  NetworkAttachmentDefinition: NetworkAttachmentDefinitionModel,
  Pod: PodModel,
  UserDefinedNetwork: UserDefinedNetworkModel,
  VirtualMachine: VirtualMachineModel,
};

const ResourcePanel: FC<{ resource: ResourceIdentity; resourceType: SupportedResourceType }> = ({
  resource,
  resourceType,
}) => {
  const { t } = useNetworkingTranslation();
  const groupVersionKind = modelToGroupVersionKind(configurationResourceModels[resourceType]);
  const [object, loaded, error] = useK8sWatchResource<K8sResourceCommon>({
    groupVersionKind,
    name: resource.name,
    namespace: resource.namespace,
  });
  const nmstateAvailable = useFlag(FLAG_NMSTATE_CRDS);
  const activeNamespace = resource.namespace ?? ALL_NAMESPACES_KEY;
  const { loaded: resourcesLoaded, resources } = useNetworkTopologyResources(
    activeNamespace,
    resource,
  );

  return (
    <StatusBox error={error} loaded={loaded}>
      {object && (
        <TopologyContextProvider
          activeNamespace={activeNamespace}
          nmstateAvailable={nmstateAvailable}
          resources={resources}
          resourcesLoaded={resourcesLoaded}
          selectedResource={{ resource: object, resourceType }}
        >
          <Stack hasGutter>
            <StackItem>
              <ResourceLink
                groupVersionKind={groupVersionKind}
                name={resource.name}
                namespace={resource.namespace}
              />
            </StackItem>
            <TopologyDrawerConfigurationAlerts />
            <StackItem component="section">
              <Title headingLevel="h4" size="md">
                {t('Network path')}
              </Title>
              <NetworkPathTab compact />
            </StackItem>
            <StackItem component="section">
              <Title headingLevel="h4" size="md">
                {t('Resources')}
              </Title>
              <ResourcesTab compact />
            </StackItem>
          </Stack>
        </TopologyContextProvider>
      )}
    </StatusBox>
  );
};

const TopologyConfigurationPanel: FC<NetworkingScope> = ({ namespace, resource }) => {
  const kind =
    resource?.kind === 'VirtualMachineInstance' ? ResourceType.VirtualMachine : resource?.kind;
  if (
    !resource ||
    !kind ||
    !Object.prototype.hasOwnProperty.call(configurationResourceModels, kind)
  ) {
    const project = getScopeNamespace({ namespace, resource });
    return project ? <NamespaceTopologyConfiguration namespace={project} /> : null;
  }

  return (
    <ResourcePanel
      key={JSON.stringify([kind, resource.namespace, resource.name])}
      resource={resource}
      resourceType={kind as SupportedResourceType}
    />
  );
};

export default TopologyConfigurationPanel;
