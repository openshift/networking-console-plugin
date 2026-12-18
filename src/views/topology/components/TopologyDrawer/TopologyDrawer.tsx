import React, { FC, ReactNode } from 'react';

import { Drawer, DrawerContent, DrawerContentBody } from '@patternfly/react-core';
import TopologyDrawerContent from '@views/topology/components/TopologyDrawer/components/TopologyDrawerContent/TopologyDrawerContent';
import { useTopologyContext } from '@views/topology/context/TopologyContext';

import NamespaceTopologyDrawerPanel from './NamespaceTopologyDrawerPanel';

type TopologyDrawerProps = {
  children: ReactNode;
  namespace?: string;
  onCloseNamespace: () => void;
};

const TopologyDrawer: FC<TopologyDrawerProps> = ({ children, namespace, onCloseNamespace }) => {
  const { selectedNode } = useTopologyContext();
  const panel = namespace ? (
    <NamespaceTopologyDrawerPanel
      key={namespace}
      namespace={namespace}
      onClose={onCloseNamespace}
    />
  ) : (
    selectedNode && <TopologyDrawerContent />
  );

  return (
    <Drawer isExpanded={Boolean(panel)} isInline position="right">
      <DrawerContent panelContent={panel}>
        <DrawerContentBody>{children}</DrawerContentBody>
      </DrawerContent>
    </Drawer>
  );
};

export default TopologyDrawer;
