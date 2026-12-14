import React, { FC } from 'react';

import {
  modelToGroupVersionKind,
  NetworkAttachmentDefinitionModel,
  NetworkPolicyModel,
} from '@kubevirt-ui-ext/kubevirt-api/console';
import {
  getGroupVersionKindForResource,
  K8sResourceCommon,
  ResourceLink,
  useK8sModel,
  useK8sWatchResource,
  useK8sWatchResources,
} from '@openshift-console/dynamic-plugin-sdk';
import { Content, List, ListItem, Stack, StackItem, Title } from '@patternfly/react-core';
import StatusBox from '@utils/components/StatusBox/StatusBox';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import { UserDefinedNetworkModelGroupVersionKind } from '@utils/models';

const NamespaceTopologyConfiguration: FC<{ namespace: string }> = ({ namespace }) => {
  const { t } = useNetworkingTranslation();
  const attachmentGroupVersionKind = modelToGroupVersionKind(NetworkAttachmentDefinitionModel);
  const [attachmentModel, attachmentModelLoading] = useK8sModel(attachmentGroupVersionKind);
  const [udnModel, udnModelLoading] = useK8sModel(UserDefinedNetworkModelGroupVersionKind);
  const [policies, policiesLoaded, policiesError] = useK8sWatchResource<K8sResourceCommon[]>({
    groupVersionKind: modelToGroupVersionKind(NetworkPolicyModel),
    isList: true,
    namespace,
    namespaced: true,
  });
  const networks = useK8sWatchResources<Record<string, K8sResourceCommon[]>>({
    ...(attachmentModel && {
      attachments: {
        groupVersionKind: attachmentGroupVersionKind,
        isList: true,
        namespace,
        namespaced: true,
      },
    }),
    ...(udnModel && {
      userDefinedNetworks: {
        groupVersionKind: UserDefinedNetworkModelGroupVersionKind,
        isList: true,
        namespace,
        namespaced: true,
      },
    }),
  });
  const groups = [
    {
      error: Object.values(networks).find(({ loadError }) => loadError)?.loadError,
      items: Object.values(networks).flatMap(({ data }) => data ?? []),
      loaded:
        !attachmentModelLoading &&
        !udnModelLoading &&
        Object.values(networks).every(({ loaded }) => loaded),
      title: t('Networks'),
    },
    {
      error: policiesError,
      items: policies ?? [],
      loaded: policiesLoaded,
      title: t('NetworkPolicies'),
    },
  ];

  return (
    <Stack hasGutter>
      {groups.map(({ error, items, loaded, title }) => (
        <StackItem key={title}>
          <Title headingLevel="h4" size="md">
            {title}
          </Title>
          <StatusBox error={error} loaded={loaded}>
            {items.length > 0 ? (
              <List isPlain>
                {items.map((item) => (
                  <ListItem key={item.metadata?.uid}>
                    <ResourceLink
                      groupVersionKind={getGroupVersionKindForResource(item)}
                      name={item.metadata?.name}
                      namespace={item.metadata?.namespace}
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Content>{t('No resources found')}</Content>
            )}
          </StatusBox>
        </StackItem>
      ))}
    </Stack>
  );
};

export default NamespaceTopologyConfiguration;
