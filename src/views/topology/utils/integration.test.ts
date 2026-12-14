import { describe, expect, it } from '@jest/globals';
import { Model } from '@patternfly/react-topology';

import {
  clearTopologyFocus,
  findFocusNode,
  networkTrafficNames,
  topologyFocusFromURL,
  topologyPath,
} from './integration';

describe('topology deep links', () => {
  it('opens namespace details on a namespace-scoped link', () => {
    const url = new URL(topologyPath({ namespace: 'payments' }), 'http://console.test');

    expect(url.pathname).toBe('/k8s/ns/payments/networking-topology');
    expect(topologyFocusFromURL(url.searchParams)).toEqual({ kind: 'Namespace', name: 'payments' });

    url.searchParams.set('searchQuery', 'api');
    const remainingParams = clearTopologyFocus(url.searchParams);
    expect(topologyFocusFromURL(remainingParams)).toBeUndefined();
    expect(remainingParams.get('searchQuery')).toBe('api');
  });

  it('targets an exact resource in its namespace without narrowing the graph', () => {
    const resource = { kind: 'Pod', name: 'api-1', namespace: 'payments' };
    const url = new URL(topologyPath({ resource }), 'http://console.test');

    expect(url.pathname).toBe('/k8s/ns/payments/networking-topology');
    expect(topologyFocusFromURL(url.searchParams)).toEqual(resource);
    expect(url.searchParams.has('resourceTypes')).toBe(false);
  });

  it('uses the cluster topology for a cluster-scoped resource', () => {
    const url = new URL(
      topologyPath({ resource: { kind: 'ClusterUserDefinedNetwork', name: 'shared' } }),
      'http://console.test',
    );
    expect(url.pathname).toBe('/k8s/all-namespaces/networking-topology');
    expect(topologyFocusFromURL(url.searchParams)).toEqual({
      kind: 'ClusterUserDefinedNetwork',
      name: 'shared',
    });
  });

  it('finds the matching VM for a VMI identity without selecting a same-named peer', () => {
    const nodes: Model['nodes'] = [
      {
        data: {
          resource: { metadata: { name: 'app', namespace: 'other' } },
          resourceType: 'VirtualMachine',
        },
        id: 'other',
        type: 'node',
      },
      {
        data: { resource: { metadata: { name: 'app', namespace: 'demo' } }, resourceType: 'Pod' },
        id: 'pod',
        type: 'node',
      },
      {
        data: {
          resource: { metadata: { name: 'app', namespace: 'demo' } },
          resourceType: 'VirtualMachine',
        },
        id: 'vm',
        type: 'node',
      },
    ];
    expect(
      findFocusNode({ nodes }, { kind: 'VirtualMachineInstance', name: 'app', namespace: 'demo' }),
    ).toBe('vm');
  });
});

describe('traffic scopes for network attachments', () => {
  it('adds the logical CUDN name when the attachment has a CUDN owner', () => {
    expect(
      networkTrafficNames('demo/generated', {
        metadata: {
          ownerReferences: [
            {
              apiVersion: 'k8s.ovn.org/v1',
              kind: 'ClusterUserDefinedNetwork',
              name: 'shared',
              uid: 'owner',
            },
          ],
        },
      }),
    ).toEqual(['demo/generated', 'shared']);
    expect(networkTrafficNames('demo/generated', {})).toEqual(['demo/generated']);
  });
});
