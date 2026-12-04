import React, { FC } from 'react';

import { NamespaceModel } from '@kubevirt-ui-ext/kubevirt-api/console';
import {
  getGroupVersionKindForModel,
  getGroupVersionKindForResource,
  ResourceLink,
} from '@openshift-console/dynamic-plugin-sdk';
import { DescriptionList } from '@patternfly/react-core';
import { DetailsItem } from '@utils/components/DetailsItem/DetailsItem';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import { getName, getNamespace, getUID } from '@utils/resources/shared';
import { useTopologyContext } from '@views/topology/context/TopologyContext';

const FallbackDetailsTab: FC = () => {
  const { t } = useNetworkingTranslation();
  const { selectedNode } = useTopologyContext();

  if (!selectedNode) return null;

  const { resource } = selectedNode;
  const resourceNamespace = getNamespace(resource);

  return (
    <DescriptionList className="pf-v6-u-pt-md">
      <DetailsItem label={t('Kind')} obj={resource} path="kind">
        {resource.kind}
      </DetailsItem>
      <DetailsItem label={t('Name')} obj={resource} path="metadata.name">
        <ResourceLink
          groupVersionKind={getGroupVersionKindForResource(resource)}
          name={getName(resource)}
          namespace={resourceNamespace}
        />
      </DetailsItem>
      {resourceNamespace && (
        <DetailsItem label={t('Namespace')} obj={resource} path="metadata.namespace">
          <ResourceLink
            groupVersionKind={getGroupVersionKindForModel(NamespaceModel)}
            name={resourceNamespace}
            namespace={null}
            title={getUID(resource)}
          />
        </DetailsItem>
      )}
    </DescriptionList>
  );
};

export default FallbackDetailsTab;
