import { describe, expect, it } from '@jest/globals';
import { ResourceType } from '@views/topology/utils/constants';

import { isTopologyDrawerFallbackResource } from './drawerUtils';

describe('isTopologyDrawerFallbackResource', () => {
  it('keeps resources with dedicated drawers out of the fallback', () => {
    expect(isTopologyDrawerFallbackResource(ResourceType.NodeInterface)).toBe(false);
    expect(isTopologyDrawerFallbackResource(ResourceType.NetworkAttachmentDefinition)).toBe(false);
  });

  it('uses the fallback for resources without dedicated drawer content', () => {
    expect(isTopologyDrawerFallbackResource(ResourceType.Service)).toBe(true);
    expect(isTopologyDrawerFallbackResource(ResourceType.Route)).toBe(true);
  });
});
