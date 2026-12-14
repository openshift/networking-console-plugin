import React, { FC, ReactNode } from 'react';

import { useResolvedExtensions } from '@openshift-console/dynamic-plugin-sdk';
import type { Extension } from '@openshift-console/dynamic-plugin-sdk/lib/types';
import { Stack, StackItem } from '@patternfly/react-core';
import type { NetworkingScope } from '@views/topology/utils/integration';
import {
  LEGACY_OBSERVABILITY_CARD,
  matchesTopologyScope,
  ObservabilityCard,
  TOPOLOGY_CARD,
} from '@views/topology/utils/integrationExtensions';

const isObservabilityCard = (extension: Extension): extension is ObservabilityCard =>
  extension.type === TOPOLOGY_CARD || extension.type === LEGACY_OBSERVABILITY_CARD;

type TopologyObservabilityProps = {
  children: (cards?: ReactNode) => ReactNode;
  onResourceDetails?: boolean;
  scope?: NetworkingScope;
};

const TopologyObservability: FC<TopologyObservabilityProps> = ({
  children,
  onResourceDetails,
  scope,
}) => {
  const [extensions] = useResolvedExtensions(isObservabilityCard);
  const matching = scope
    ? extensions.filter(
        ({ properties }) =>
          (!onResourceDetails || properties.showOnResourceDetails) &&
          matchesTopologyScope(scope, properties),
      )
    : [];

  return children(
    matching.length > 0 ? (
      <Stack hasGutter>
        {matching.map(({ properties: { component: Card, id } }) => (
          <StackItem key={id}>
            <Card {...scope} />
          </StackItem>
        ))}
      </Stack>
    ) : undefined,
  );
};

export default TopologyObservability;
