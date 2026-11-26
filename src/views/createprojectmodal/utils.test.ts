import { k8sPatch, Operator } from '@openshift-console/dynamic-plugin-sdk';
import { ClusterUserDefinedNetworkModel } from '@utils/models';
import { PROJECT_NAME_LABEL_KEY } from '@utils/resources/udns/constants';

import { patchClusterUDN } from './utils';

jest.mock('@openshift-console/dynamic-plugin-sdk', () => ({
  k8sPatch: jest.fn().mockResolvedValue(undefined),
  Operator: { In: 'In' },
}));

jest.mock('@utils/models', () => ({
  ClusterUserDefinedNetworkModel: {},
}));

const mockedK8sPatch = k8sPatch as jest.MockedFunction<typeof k8sPatch>;

const KEY = PROJECT_NAME_LABEL_KEY;

const makeCUDN = (overrides: Record<string, unknown> = {}) =>
  ({
    apiVersion: 'k8s.ovn.org/v1',
    kind: 'ClusterUserDefinedNetwork',
    metadata: { name: 'test-cudn' },
    spec: overrides.spec ?? (overrides as unknown as { namespaceSelector: unknown }),
  }) as unknown as Parameters<typeof patchClusterUDN>[0];

beforeEach(() => {
  jest.clearAllMocks();
});

describe('patchClusterUDN', () => {
  it('migrates an empty matchLabels value and adds the new project (no matchExpressions)', async () => {
    const cudn = makeCUDN({
      spec: { namespaceSelector: { matchLabels: { [KEY]: '' } } },
    });

    await patchClusterUDN(cudn, 'beta', (k) => k);

    expect(mockedK8sPatch).toHaveBeenCalledTimes(1);
    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'remove',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
      },
      {
        op: 'add',
        path: '/spec/namespaceSelector/matchExpressions',
        value: [{ key: KEY, operator: Operator.In, values: ['beta'] }],
      },
    ]);
    expect((mockedK8sPatch.mock.calls[0][0] as { model: unknown }).model).toBe(
      ClusterUserDefinedNetworkModel,
    );
  });

  it('migrates an empty matchLabels value with empty matchExpressions array', async () => {
    const cudn = makeCUDN({
      spec: { namespaceSelector: { matchExpressions: [], matchLabels: { [KEY]: '' } } },
    });

    await patchClusterUDN(cudn, 'beta', (k) => k);

    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'remove',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
      },
      {
        op: 'add',
        path: '/spec/namespaceSelector/matchExpressions/-',
        value: { key: KEY, operator: Operator.In, values: ['beta'] },
      },
    ]);
  });

  it('migrates an empty matchLabels value into an existing name expression', async () => {
    const cudn = makeCUDN({
      spec: {
        namespaceSelector: {
          matchExpressions: [{ key: KEY, operator: 'In', values: ['alpha'] }],
          matchLabels: { [KEY]: '' },
        },
      },
    });

    await patchClusterUDN(cudn, 'beta', (k) => k);

    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'remove',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
      },
      {
        op: 'replace',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['alpha', 'beta'],
      },
    ]);
  });

  it('still migrates a non-empty matchLabels value', async () => {
    const cudn = makeCUDN({
      spec: {
        namespaceSelector: {
          matchExpressions: [{ key: KEY, operator: 'In', values: ['gamma'] }],
          matchLabels: { [KEY]: 'alpha' },
        },
      },
    });

    await patchClusterUDN(cudn, 'beta', (k) => k);

    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'remove',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
      },
      {
        op: 'replace',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['gamma', 'alpha', 'beta'],
      },
    ]);
  });
});
