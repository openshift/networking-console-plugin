import { describe, expect, it, jest } from '@jest/globals';

jest.mock('@patternfly/react-table', () => ({
  SortByDirection: { asc: 'asc', desc: 'desc' },
}));

jest.mock('@utils/resources/shared', () => ({
  getName: jest.fn(),
  getNamespace: jest.fn(),
}));

import type { IoK8sApiCoreV1Pod } from '@kubevirt-ui-ext/kubevirt-api/kubernetes';

import { getPodPhase } from './utils';

const makeRunningPodWithSidecar = (sidecarState: Record<string, unknown>): IoK8sApiCoreV1Pod =>
  ({
    metadata: { name: 'predictor' },
    spec: {
      containers: [{ name: 'predictor' }],
      initContainers: [
        { name: 'storage-initializer' },
        { name: 'logging-sidecar', restartPolicy: 'Always' },
      ],
    },
    status: {
      containerStatuses: [
        {
          name: 'predictor',
          ready: true,
          restartCount: 0,
          state: { running: {} },
        },
      ],
      initContainerStatuses: [
        {
          name: 'storage-initializer',
          ready: false,
          restartCount: 0,
          state: { terminated: { exitCode: 0 } },
        },
        {
          name: 'logging-sidecar',
          ready: true,
          restartCount: 0,
          state: sidecarState,
        },
      ],
      phase: 'Running',
    },
  }) as IoK8sApiCoreV1Pod;

describe('getPodPhase', () => {
  it('does not report a running native sidecar as initialization in progress', () => {
    expect(getPodPhase(makeRunningPodWithSidecar({ running: {} }))).toBe('Running');
  });

  it('reports a restartable init container that has not started as initialization in progress', () => {
    expect(getPodPhase(makeRunningPodWithSidecar({ waiting: {} }))).toBe('Init:1/2');
  });
});
