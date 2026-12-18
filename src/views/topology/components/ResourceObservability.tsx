import React, { FC } from 'react';

import { PageSection } from '@patternfly/react-core';
import type { NetworkingScope } from '@views/topology/utils/integration';

import TopologyObservability from './TopologyObservability';

const ResourceObservability: FC<NetworkingScope> = (scope) => (
  <TopologyObservability onResourceDetails scope={scope}>
    {(cards) => cards && <PageSection>{cards}</PageSection>}
  </TopologyObservability>
);

export default ResourceObservability;
