import React, { FC, ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router';

import {
  ActionServiceProvider,
  useResolvedExtensions,
} from '@openshift-console/dynamic-plugin-sdk';
import type { Extension } from '@openshift-console/dynamic-plugin-sdk/lib/types';
import {
  DrawerColorVariant,
  DrawerPanelBody,
  DrawerSection,
  Stack,
  StackItem,
  Tab,
  Tabs,
} from '@patternfly/react-core';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import TopologyObservability from '@views/topology/components/TopologyObservability';
import type { NetworkingScope } from '@views/topology/utils/integration';
import {
  matchesTopologyScope,
  TOPOLOGY_LINKS,
  TOPOLOGY_TAB,
  TopologyTab,
} from '@views/topology/utils/integrationExtensions';

const isTopologyTab = (extension: Extension): extension is TopologyTab =>
  extension.type === TOPOLOGY_TAB;

type TopologyDrawerTabsProps = {
  scope?: NetworkingScope;
  selectionKey?: string;
  tabs: { content: ReactNode; disabled?: boolean; id: string; title: string }[];
};

const TopologyDrawerTabs: FC<TopologyDrawerTabsProps> = ({ scope, selectionKey, tabs }) => {
  const { t } = useNetworkingTranslation();
  const [selected, setSelected] = useState<string>();
  const [extensions] = useResolvedExtensions(isTopologyTab);
  useEffect(() => setSelected(undefined), [selectionKey]);

  const renderTabs = (observability?: ReactNode) => {
    const available: TopologyDrawerTabsProps['tabs'] = [
      ...tabs,
      ...(observability
        ? [{ content: observability, id: 'observability', title: t('Observability') }]
        : []),
      ...extensions.flatMap(({ properties }) =>
        scope && matchesTopologyScope(scope, properties)
          ? [
              {
                content: <properties.component {...scope} />,
                id: `extension:${properties.id}`,
                title: properties.title,
              },
            ]
          : [],
      ),
    ];
    const current =
      available.find(({ disabled, id }) => selected === id && !disabled) ?? available[0];

    return (
      <>
        {available.length > 1 && (
          <DrawerSection colorVariant={DrawerColorVariant.secondary}>
            <Tabs activeKey={current.id} onSelect={(_, key) => setSelected(String(key))}>
              {available.map(({ disabled, id, title }) => (
                <Tab eventKey={id} isDisabled={disabled} key={id} title={title} />
              ))}
            </Tabs>
          </DrawerSection>
        )}
        <DrawerPanelBody className="topology-drawer__content">
          <React.Fragment key={current.id}>{current.content}</React.Fragment>
        </DrawerPanelBody>
      </>
    );
  };

  if (!scope) return renderTabs();

  return (
    <TopologyObservability scope={scope}>
      {(cards) => (
        <ActionServiceProvider context={{ [TOPOLOGY_LINKS]: scope }}>
          {({ actions }) => {
            const links = actions.flatMap(({ cta, disabled, id, label }) =>
              typeof cta === 'object' && !disabled && cta.href
                ? [{ href: cta.href, id, label }]
                : [],
            );
            return renderTabs(
              cards || links.length ? (
                <Stack hasGutter>
                  {cards && <StackItem>{cards}</StackItem>}
                  {links.map(({ href, id, label }) => (
                    <StackItem key={id}>
                      <Link to={href}>{label}</Link>
                    </StackItem>
                  ))}
                </Stack>
              ) : undefined,
            );
          }}
        </ActionServiceProvider>
      )}
    </TopologyObservability>
  );
};

export default TopologyDrawerTabs;
