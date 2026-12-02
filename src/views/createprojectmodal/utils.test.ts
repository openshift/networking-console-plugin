import { TFunction } from 'i18next';

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { k8sPatch, Operator } from '@openshift-console/dynamic-plugin-sdk';
import { ClusterUserDefinedNetworkModel } from '@utils/models';
import { PROJECT_NAME_LABEL_KEY } from '@utils/resources/udns/constants';

import { patchClusterUDN } from './utils';

jest.mock('@openshift-console/dynamic-plugin-sdk', () => ({
  k8sPatch: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
  Operator: { In: 'In' },
}));

jest.mock('@utils/models', () => ({
  ClusterUserDefinedNetworkModel: {},
}));

const mockedK8sPatch = k8sPatch as jest.MockedFunction<typeof k8sPatch>;

const KEY = PROJECT_NAME_LABEL_KEY;

const t = ((key: string) => key) as unknown as TFunction;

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

    await patchClusterUDN(cudn, 'beta', t);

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

    await patchClusterUDN(cudn, 'beta', t);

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

    await patchClusterUDN(cudn, 'beta', t);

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
        op: 'replace',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['beta'],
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

    await patchClusterUDN(cudn, 'beta', t);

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
        op: 'replace',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['beta'],
      },
    ]);
  });
  it('keeps the label value that the name expression also selects', async () => {
    const cudn = makeCUDN({
      spec: {
        namespaceSelector: {
          matchExpressions: [{ key: KEY, operator: 'In', values: ['alpha', 'gamma'] }],
          matchLabels: { [KEY]: 'alpha' },
        },
      },
    });

    await patchClusterUDN(cudn, 'beta', t);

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
        op: 'replace',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['alpha', 'beta'],
      },
    ]);
  });

  it('does not patch an empty selector', async () => {
    const cudn = makeCUDN({ spec: { namespaceSelector: {} } });
    await patchClusterUDN(cudn, 'beta', t);
    expect(mockedK8sPatch).not.toHaveBeenCalled();
  });

  it('does not patch an empty selector with empty arrays', async () => {
    const cudn = makeCUDN({
      spec: { namespaceSelector: { matchExpressions: [], matchLabels: {} } },
    });
    await patchClusterUDN(cudn, 'beta', t);
    expect(mockedK8sPatch).not.toHaveBeenCalled();
  });

  it('rejects a non-name matchLabels key without patching', async () => {
    const cudn = makeCUDN({ spec: { namespaceSelector: { matchLabels: { team: 'blue' } } } });
    await expect(patchClusterUDN(cudn, 'beta', t)).rejects.toThrow();
    expect(mockedK8sPatch).not.toHaveBeenCalled();
  });

  it('folds two In expressions with the same values', async () => {
    const expr = { key: KEY, operator: 'In', values: ['alpha'] };
    const cudn = makeCUDN({
      spec: { namespaceSelector: { matchExpressions: [expr, { ...expr }] } },
    });
    await patchClusterUDN(cudn, 'beta', t);
    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    expect(data).toEqual([
      {
        op: 'replace',
        path: '/spec/namespaceSelector/matchExpressions/0/values',
        value: ['alpha', 'beta'],
      },
      {
        op: 'test',
        path: '/spec/namespaceSelector/matchExpressions/1',
        value: expr,
      },
      { op: 'remove', path: '/spec/namespaceSelector/matchExpressions/1' },
    ]);
  });

  it('intersects two In expressions with different values', async () => {
    const cudn = makeCUDN({
      spec: {
        namespaceSelector: {
          matchExpressions: [
            { key: KEY, operator: 'In', values: ['a', 'b'] },
            { key: KEY, operator: 'In', values: ['b', 'c'] },
          ],
        },
      },
    });
    await patchClusterUDN(cudn, 'd', t);
    const { data } = mockedK8sPatch.mock.calls[0][0] as { data: unknown[] };
    // First expression's values should be intersection + new project
    const replaceOp = (data as { op: string; path: string; value: unknown }[]).find(
      (op) => op.op === 'replace',
    );
    expect(replaceOp?.value).toEqual(['b', 'd']);
  });

  it('rejects a later non-In name expression without patching', async () => {
    const cudn = makeCUDN({
      spec: {
        namespaceSelector: {
          matchExpressions: [
            { key: KEY, operator: 'In', values: ['alpha'] },
            { key: KEY, operator: 'Exists' },
          ],
        },
      },
    });
    await expect(patchClusterUDN(cudn, 'beta', t)).rejects.toThrow();
    expect(mockedK8sPatch).not.toHaveBeenCalled();
  });
});
