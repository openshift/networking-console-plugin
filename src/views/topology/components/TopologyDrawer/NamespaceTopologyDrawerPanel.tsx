import React, { FC } from 'react';

import { modelToGroupVersionKind, NamespaceModel } from '@kubevirt-ui-ext/kubevirt-api/console';
import { ResourceLink } from '@openshift-console/dynamic-plugin-sdk';
import {
  DrawerActions,
  DrawerCloseButton,
  DrawerHead,
  DrawerPanelContent,
  Title,
} from '@patternfly/react-core';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import NamespaceTopologyConfiguration from '@views/topology/components/NamespaceTopologyConfiguration';

import TopologyDrawerTabs from './TopologyDrawerTabs';

type NamespaceTopologyDrawerPanelProps = {
  namespace: string;
  onClose: () => void;
};

const NamespaceTopologyDrawerPanel: FC<NamespaceTopologyDrawerPanelProps> = ({
  namespace,
  onClose,
}) => {
  const { t } = useNetworkingTranslation();

  return (
    <DrawerPanelContent className="topology-drawer__panel" isResizable minSize="400px">
      <DrawerHead>
        <Title headingLevel="h2" size="xl">
          <ResourceLink
            groupVersionKind={modelToGroupVersionKind(NamespaceModel)}
            name={namespace}
          />
        </Title>
        <DrawerActions>
          <DrawerCloseButton onClick={onClose} />
        </DrawerActions>
      </DrawerHead>
      <TopologyDrawerTabs
        scope={{ namespace, resource: { kind: 'Namespace', name: namespace } }}
        tabs={[
          {
            content: <NamespaceTopologyConfiguration namespace={namespace} />,
            id: 'configuration',
            title: t('Network configuration'),
          },
        ]}
      />
    </DrawerPanelContent>
  );
};

export default NamespaceTopologyDrawerPanel;
