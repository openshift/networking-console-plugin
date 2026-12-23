import { describe, expect, it } from '@jest/globals';
import {
  PROJECT_ALLOW_POD_NETWORK_ANNOTATION,
  PROJECT_ALLOW_POD_NETWORK_FALSE_VALUE,
  PROJECT_DEFAULT_NETWORK_ANNOTATION,
  PROJECT_POD_NETWORK_VALUE,
} from '@utils/resources/nads/constants';

import {
  JSON_PATCH_OP_ADD,
  JSON_PATCH_OP_REMOVE,
  JSON_PATCH_OP_REPLACE,
  JSON_PATCH_OP_TEST,
  METADATA_ANNOTATIONS_PATH,
  METADATA_RESOURCE_VERSION_PATH,
} from './constants';
import { ProjectNetworkSettingsFormState } from './types';
import {
  buildProjectNetworkSettingsPatches,
  getDesiredAnnotations,
  patchSafeKey,
  toNamespaceResource,
} from './utils';

const ALLOW_PATH = `${METADATA_ANNOTATIONS_PATH}/kubevirt.io~1allow-pod-network`;
const DEFAULT_PATH = `${METADATA_ANNOTATIONS_PATH}/kubevirt.io~1default-network`;
const RESOURCE_VERSION = '12345';

const form = (
  overrides: Partial<ProjectNetworkSettingsFormState> = {},
): ProjectNetworkSettingsFormState => ({
  allowPodNetwork: true,
  preSelectedNetwork: PROJECT_POD_NETWORK_VALUE,
  ...overrides,
});

const desired = (overrides: Partial<ProjectNetworkSettingsFormState> = {}) =>
  getDesiredAnnotations(form(overrides));

describe('patchSafeKey', () => {
  it('escapes ~ before / so nested escapes stay valid (RFC 6902)', () => {
    expect(patchSafeKey('kubevirt.io/allow-pod-network')).toBe('kubevirt.io~1allow-pod-network');
    expect(patchSafeKey('a~b/c')).toBe('a~0b~1c');
    expect(patchSafeKey('plain')).toBe('plain');
  });
});

describe('getDesiredAnnotations', () => {
  it('returns an empty map for the default form (pod network allowed, pod pre-selected)', () => {
    expect(desired()).toEqual({});
  });

  it('sets allow-pod-network=false when pod network is disabled', () => {
    expect(desired({ allowPodNetwork: false, preSelectedNetwork: '' })).toEqual({
      [PROJECT_ALLOW_POD_NETWORK_ANNOTATION]: PROJECT_ALLOW_POD_NETWORK_FALSE_VALUE,
    });
  });

  it('sets default-network when a NAD is selected', () => {
    expect(desired({ preSelectedNetwork: 'local-bridge' })).toEqual({
      [PROJECT_DEFAULT_NETWORK_ANNOTATION]: 'local-bridge',
    });
  });

  it('does not emit default-network for the Pod network sentinel', () => {
    expect(desired({ preSelectedNetwork: PROJECT_POD_NETWORK_VALUE })).toEqual({});
  });
});

describe('buildProjectNetworkSettingsPatches', () => {
  it('returns no patches when annotations are missing and the desired map is empty', () => {
    expect(buildProjectNetworkSettingsPatches(undefined, desired(), RESOURCE_VERSION)).toEqual([]);
  });

  it('tests resourceVersion then adds the whole annotations object when none exist', () => {
    expect(
      buildProjectNetworkSettingsPatches(
        undefined,
        desired({ preSelectedNetwork: 'local-bridge' }),
        RESOURCE_VERSION,
      ),
    ).toEqual([
      {
        op: JSON_PATCH_OP_TEST,
        path: METADATA_RESOURCE_VERSION_PATH,
        value: RESOURCE_VERSION,
      },
      {
        op: JSON_PATCH_OP_ADD,
        path: METADATA_ANNOTATIONS_PATH,
        value: { [PROJECT_DEFAULT_NETWORK_ANNOTATION]: 'local-bridge' },
      },
    ]);
  });

  it('tests resourceVersion then adds allow-pod-network when annotations are missing', () => {
    expect(
      buildProjectNetworkSettingsPatches(
        undefined,
        desired({ allowPodNetwork: false, preSelectedNetwork: '' }),
        RESOURCE_VERSION,
      ),
    ).toEqual([
      {
        op: JSON_PATCH_OP_TEST,
        path: METADATA_RESOURCE_VERSION_PATH,
        value: RESOURCE_VERSION,
      },
      {
        op: JSON_PATCH_OP_ADD,
        path: METADATA_ANNOTATIONS_PATH,
        value: { [PROJECT_ALLOW_POD_NETWORK_ANNOTATION]: PROJECT_ALLOW_POD_NETWORK_FALSE_VALUE },
      },
    ]);
  });

  it('uses ~1-escaped paths when adding individual annotation keys', () => {
    const patches = buildProjectNetworkSettingsPatches(
      { 'openshift.io/display-name': 'demo' },
      desired({ allowPodNetwork: false, preSelectedNetwork: 'local-bridge' }),
      RESOURCE_VERSION,
    );

    expect(patches).toEqual([
      {
        op: JSON_PATCH_OP_ADD,
        path: ALLOW_PATH,
        value: PROJECT_ALLOW_POD_NETWORK_FALSE_VALUE,
      },
      {
        op: JSON_PATCH_OP_ADD,
        path: DEFAULT_PATH,
        value: 'local-bridge',
      },
    ]);
  });

  it('tests then replaces an existing default-network annotation', () => {
    expect(
      buildProjectNetworkSettingsPatches(
        { [PROJECT_DEFAULT_NETWORK_ANNOTATION]: 'old-bridge' },
        desired({ preSelectedNetwork: 'new-bridge' }),
        RESOURCE_VERSION,
      ),
    ).toEqual([
      { op: JSON_PATCH_OP_TEST, path: DEFAULT_PATH, value: 'old-bridge' },
      { op: JSON_PATCH_OP_REPLACE, path: DEFAULT_PATH, value: 'new-bridge' },
    ]);
  });

  it('tests then removes managed annotations when returning to defaults', () => {
    expect(
      buildProjectNetworkSettingsPatches(
        {
          [PROJECT_ALLOW_POD_NETWORK_ANNOTATION]: PROJECT_ALLOW_POD_NETWORK_FALSE_VALUE,
          [PROJECT_DEFAULT_NETWORK_ANNOTATION]: 'local-bridge',
        },
        desired(),
        RESOURCE_VERSION,
      ),
    ).toEqual([
      {
        op: JSON_PATCH_OP_TEST,
        path: ALLOW_PATH,
        value: PROJECT_ALLOW_POD_NETWORK_FALSE_VALUE,
      },
      { op: JSON_PATCH_OP_REMOVE, path: ALLOW_PATH },
      { op: JSON_PATCH_OP_TEST, path: DEFAULT_PATH, value: 'local-bridge' },
      { op: JSON_PATCH_OP_REMOVE, path: DEFAULT_PATH },
    ]);
  });

  it('returns no patches when the desired map already matches the annotations', () => {
    expect(
      buildProjectNetworkSettingsPatches(
        {
          [PROJECT_ALLOW_POD_NETWORK_ANNOTATION]: PROJECT_ALLOW_POD_NETWORK_FALSE_VALUE,
          [PROJECT_DEFAULT_NETWORK_ANNOTATION]: 'local-bridge',
        },
        desired({ allowPodNetwork: false, preSelectedNetwork: 'local-bridge' }),
        RESOURCE_VERSION,
      ),
    ).toEqual([]);
  });

  it('does not emit a default-network annotation for the Pod network sentinel', () => {
    const patches = buildProjectNetworkSettingsPatches(
      { 'openshift.io/display-name': 'demo' },
      desired({ preSelectedNetwork: PROJECT_POD_NETWORK_VALUE }),
      RESOURCE_VERSION,
    );
    expect(patches).toEqual([]);
  });
});

describe('toNamespaceResource', () => {
  const namespace = {
    apiVersion: 'v1',
    kind: 'Namespace',
    metadata: {
      name: 'net-int-project',
      resourceVersion: '12345',
    },
  };

  it('maps to a Namespace identity with name only', () => {
    expect(toNamespaceResource(namespace)).toEqual({
      apiVersion: 'v1',
      kind: 'Namespace',
      metadata: { name: 'net-int-project' },
    });
  });
});
