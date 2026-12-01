import { k8sPatch, Operator } from '@openshift-console/dynamic-plugin-sdk';
import { ClusterUserDefinedNetworkModel } from '@utils/models';
import { PROJECT_NAME_LABEL_KEY } from '@utils/resources/udns/constants';

import { getClusterUDNSelectorError, patchClusterUDN } from './utils';

jest.mock('unique-names-generator', () => ({
  animals: [],
  colors: [],
  uniqueNamesGenerator: () => 'mock-name',
}));

jest.mock('@openshift-console/dynamic-plugin-sdk', () => ({
  k8sPatch: jest.fn().mockResolvedValue(undefined),
  Operator: { Exists: 'Exists', In: 'In', NotIn: 'NotIn' },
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

    await patchClusterUDN(cudn, 'beta');

    expect(mockedK8sPatch).toHaveBeenCalledTimes(1);
    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'test',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
        value: '',
      },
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

    await patchClusterUDN(cudn, 'beta');

    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'test',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
        value: '',
      },
      {
        op: 'remove',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
      },
      {
        op: 'test',
        path: '/spec/namespaceSelector/matchExpressions',
        value: [],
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

    await patchClusterUDN(cudn, 'beta');

    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'test',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
        value: '',
      },
      {
        op: 'remove',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
      },
      {
        op: 'test',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['alpha'],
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

    await patchClusterUDN(cudn, 'beta');

    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'test',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
        value: 'alpha',
      },
      {
        op: 'remove',
        path: `/spec/namespaceSelector/matchLabels/${KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`,
      },
      {
        op: 'test',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['gamma'],
      },
      {
        op: 'replace',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['gamma', 'alpha', 'beta'],
      },
    ]);
  });

  it('creates selector when none exists', async () => {
    const cudn = makeCUDN({ spec: {} as never });

    await patchClusterUDN(cudn, 'beta');

    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'add',
        path: '/spec/namespaceSelector',
        value: { matchExpressions: [{ key: KEY, operator: Operator.In, values: ['beta'] }] },
      },
    ]);
  });

  it('adds project to existing In expression when no label', async () => {
    const cudn = makeCUDN({
      spec: {
        namespaceSelector: { matchExpressions: [{ key: KEY, operator: 'In', values: ['alpha'] }] },
      },
    });

    await patchClusterUDN(cudn, 'beta');

    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      { op: 'test', path: '/spec/namespaceSelector/matchExpressions/0/values', value: ['alpha'] },
      {
        op: 'replace',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['alpha', 'beta'],
      },
    ]);
  });

  it('does not patch when selector is empty', async () => {
    const cudn = makeCUDN({ spec: { namespaceSelector: {} } });

    await patchClusterUDN(cudn, 'beta');

    expect(mockedK8sPatch).not.toHaveBeenCalled();
  });

  it('does not patch when selector has empty matchLabels and empty matchExpressions', async () => {
    const cudn = makeCUDN({
      spec: { namespaceSelector: { matchExpressions: [], matchLabels: {} } },
    });

    await patchClusterUDN(cudn, 'beta');

    expect(mockedK8sPatch).not.toHaveBeenCalled();
  });
});

describe('getClusterUDNSelectorError', () => {
  const t = (key: string, opts?: unknown) => key + JSON.stringify(opts);

  it('returns message containing team for non-name matchLabels key', () => {
    const cudn = makeCUDN({ spec: { namespaceSelector: { matchLabels: { team: 'blue' } } } });
    const result = getClusterUDNSelectorError(cudn, 'my-project', t);
    expect(result).toContain('team');
  });

  it('returns message containing foo for non-name matchExpressions key', () => {
    const cudn = makeCUDN({
      spec: {
        namespaceSelector: { matchExpressions: [{ key: 'foo', operator: 'In', values: ['bar'] }] },
      },
    });
    const result = getClusterUDNSelectorError(cudn, 'my-project', t);
    expect(result).toContain('foo');
  });

  it('returns message containing NotIn for name expression with NotIn operator', () => {
    const cudn = makeCUDN({
      spec: {
        namespaceSelector: {
          matchExpressions: [{ key: KEY, operator: 'NotIn', values: ['other'] }],
        },
      },
    });
    const result = getClusterUDNSelectorError(cudn, 'my-project', t);
    expect(result).toContain('NotIn');
  });

  it('returns undefined for valid selector', () => {
    const cudn = makeCUDN({
      spec: {
        namespaceSelector: { matchExpressions: [{ key: KEY, operator: 'In', values: ['alpha'] }] },
      },
    });
    expect(getClusterUDNSelectorError(cudn, 'beta', t)).toBeUndefined();
  });

  it('returns undefined for empty selector', () => {
    const cudn = makeCUDN({ spec: { namespaceSelector: {} } });
    expect(getClusterUDNSelectorError(cudn, 'beta', t)).toBeUndefined();
  });

  it('returns undefined when no selector', () => {
    const cudn = makeCUDN({ spec: {} as never });
    expect(getClusterUDNSelectorError(cudn, 'beta', t)).toBeUndefined();
  });
});
