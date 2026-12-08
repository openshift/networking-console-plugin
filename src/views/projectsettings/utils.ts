import { NamespaceModel } from '@kubevirt-ui-ext/kubevirt-api/console';
import { k8sPatch, K8sResourceCommon, Patch } from '@openshift-console/dynamic-plugin-sdk';
import {
  PROJECT_ALLOW_POD_NETWORK_ANNOTATION,
  PROJECT_ALLOW_POD_NETWORK_FALSE_VALUE,
  PROJECT_DEFAULT_NETWORK_ANNOTATION,
  PROJECT_POD_NETWORK_VALUE,
} from '@utils/resources/nads/constants';
import { getProjectNetworkSettings, ProjectNetworkSettings } from '@utils/resources/nads/selectors';
import { getAnnotations, getName, getResourceVersion } from '@utils/resources/shared';

import {
  JSON_PATCH_OP_ADD as ADD,
  JSON_PATCH_OP_REMOVE as REMOVE,
  JSON_PATCH_OP_REPLACE as REPLACE,
  JSON_PATCH_OP_TEST as TEST,
  METADATA_ANNOTATIONS_PATH,
  METADATA_RESOURCE_VERSION_PATH,
} from './constants';
import { ProjectNetworkSettingsFormState } from './types';

// JSON Patch paths use '/' as a segment separator (RFC 6902). Annotation keys often
// contain '/', so escape '~' → '~0' and '/' → '~1' (e.g. kubevirt.io/allow-pod-network
// → /metadata/annotations/kubevirt.io~1allow-pod-network).
export const patchSafeKey = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1');

const annotationPath = (key: string): string => `${METADATA_ANNOTATIONS_PATH}/${patchSafeKey(key)}`;

export const getDesiredAnnotations = (
  formState: ProjectNetworkSettingsFormState,
): Record<string, string> => {
  const desired: Record<string, string> = {};

  if (!formState.allowPodNetwork) {
    desired[PROJECT_ALLOW_POD_NETWORK_ANNOTATION] = PROJECT_ALLOW_POD_NETWORK_FALSE_VALUE;
  }

  if (formState.preSelectedNetwork && formState.preSelectedNetwork !== PROJECT_POD_NETWORK_VALUE) {
    desired[PROJECT_DEFAULT_NETWORK_ANNOTATION] = formState.preSelectedNetwork;
  }

  return desired;
};

export const buildProjectNetworkSettingsPatches = (
  currentAnnotations: Record<string, string> | undefined,
  desired: Record<string, string>,
  resourceVersion: string | undefined,
): Patch[] => {
  const managedKeys = [PROJECT_ALLOW_POD_NETWORK_ANNOTATION, PROJECT_DEFAULT_NETWORK_ANNOTATION];

  if (!currentAnnotations) {
    if (Object.keys(desired).length === 0) {
      return [];
    }

    // add will replace previous value (if such would be added in the meantime) and there is no easy way to check for absence of the key
    // using revisionVersion is workaround - it could lead to false possitives due to unrelated changes but the risk is low because the data is refreshed in the background
    return [
      {
        op: TEST,
        path: METADATA_RESOURCE_VERSION_PATH,
        value: resourceVersion,
      },
      {
        op: ADD,
        path: METADATA_ANNOTATIONS_PATH,
        value: desired,
      },
    ];
  }

  const patches: Patch[] = [];

  for (const key of managedKeys) {
    const desiredValue = desired[key];
    const hasAnnotation = Object.prototype.hasOwnProperty.call(currentAnnotations, key);
    const path = annotationPath(key);

    if (desiredValue === undefined) {
      if (hasAnnotation) {
        // Verify the annotation is unchanged before removing it.
        patches.push({
          op: TEST,
          path,
          value: currentAnnotations[key],
        });
        patches.push({
          op: REMOVE,
          path,
        });
      }
      continue;
    }

    if (currentAnnotations[key] === desiredValue) {
      continue;
    }

    if (hasAnnotation) {
      // Verify the annotation is unchanged before replacing it.
      patches.push({
        op: TEST,
        path,
        value: currentAnnotations[key],
      });
      patches.push({
        op: REPLACE,
        path,
        value: desiredValue,
      });
    } else {
      patches.push({
        op: ADD,
        path,
        value: desiredValue,
      });
    }
  }

  return patches;
};

export type PatchProjectNetworkSettingsResult = {
  resourceVersion?: string;
  settings: ProjectNetworkSettings;
};

export const patchProjectNetworkSettings = async (
  namespace: K8sResourceCommon,
  formState: ProjectNetworkSettingsFormState,
): Promise<false | PatchProjectNetworkSettingsResult> => {
  const currentAnnotations = getAnnotations(namespace);
  const desired = getDesiredAnnotations(formState);
  const patches = buildProjectNetworkSettingsPatches(
    currentAnnotations,
    desired,
    getResourceVersion(namespace),
  );

  if (patches.length === 0) {
    return false;
  }

  const updatedNamespace = await k8sPatch({
    data: patches,
    model: NamespaceModel,
    resource: toNamespaceResource(namespace),
  });

  return {
    resourceVersion: getResourceVersion(updatedNamespace),
    settings: getProjectNetworkSettings(updatedNamespace),
  };
};

export const toNamespaceResource = (namespace: K8sResourceCommon): K8sResourceCommon => {
  return {
    apiVersion: NamespaceModel.apiVersion,
    kind: NamespaceModel.kind,
    metadata: {
      name: getName(namespace),
    },
  };
};

export const getPreselectedNetwork = (
  defaultNADName: string | undefined,
  isPodNetworkAllowed: boolean,
) => {
  return defaultNADName ?? (isPodNetworkAllowed ? PROJECT_POD_NETWORK_VALUE : undefined);
};

/** Clear (`''`) and Pod network are equivalent to no default-NAD annotation. */
export const normalizeDefaultNetwork = (network: string | undefined): string | undefined =>
  !network || network === PROJECT_POD_NETWORK_VALUE ? undefined : network;
