import { useEffect, useMemo, useState } from 'react';
import { partition } from 'lodash';

import { IoK8sApiCoreV1ConfigMap } from '@kubevirt-ui-ext/kubevirt-api/kubernetes';
import {
  checkAccess,
  useAccessReview,
  useK8sWatchResource,
} from '@openshift-console/dynamic-plugin-sdk';
import { ImpersonateKind } from '@openshift-console/dynamic-plugin-sdk/lib/app/redux-types';
import { networkConsole } from '@utils/utils';

import { getLabels } from '../shared';

import { DEAMON_CONFIG_FILE_NAME, GLOBAL_NAD_NAMESPACES, NADRole, UDN_LABEL } from './constants';
import {
  multusDaemonConfigResource,
  multusDaemonConfigWatchResource,
  nadListResourceTemplate,
} from './resourceTemplates';
import { getNADRole } from './selectors';
import { NetworkAttachmentDefinitionKind } from './types';

export const isUserDefinedNetworkNAD = (nad: NetworkAttachmentDefinitionKind) =>
  Object.keys(nad?.metadata?.labels || {})?.includes(UDN_LABEL);

type FilterUDNNADsResult = {
  primary: NetworkAttachmentDefinitionKind[];
  regular: NetworkAttachmentDefinitionKind[];
};

export const filterUDNNADs = (nads: NetworkAttachmentDefinitionKind[]): FilterUDNNADsResult => {
  const [regular, primary] = partition(
    nads,
    (nad) =>
      getNADRole(nad) !== NADRole.Primary &&
      (getLabels(nad)?.[UDN_LABEL] === undefined ||
        getNADRole(nad) === NADRole.Secondary ||
        !getNADRole(nad)),
  ) as [NetworkAttachmentDefinitionKind[], NetworkAttachmentDefinitionKind[]];
  return { primary, regular };
};

const EMPTY_ARRAY: string[] = [];

export const useGlobalNamespaces = (impersonate?: ImpersonateKind): [string[], boolean] => {
  const [hasAccessToMultusDaemonConfig, isLoadingMultusDaemonConfig] = useAccessReview(
    multusDaemonConfigResource,
    impersonate,
  );

  const canGetMultusDaemonConfig = hasAccessToMultusDaemonConfig && !isLoadingMultusDaemonConfig;

  const [configMap, loaded, error] = useK8sWatchResource<IoK8sApiCoreV1ConfigMap>(
    canGetMultusDaemonConfig ? multusDaemonConfigWatchResource : null,
  );

  const daemonConfig = configMap?.data?.[DEAMON_CONFIG_FILE_NAME] ?? '';
  const isFallbackNeeded = !canGetMultusDaemonConfig || error;
  const globalNamespaces = useMemo(() => {
    if (isFallbackNeeded) return [...GLOBAL_NAD_NAMESPACES];
    return parseGlobalNamespaces(daemonConfig);
  }, [daemonConfig, isFallbackNeeded]);

  const [allowedNamespaces, isLoadingAllowedNamespaces] = useNADAccessReview(
    globalNamespaces,
    impersonate,
  );

  return [allowedNamespaces, isLoadingMultusDaemonConfig || !loaded || isLoadingAllowedNamespaces];
};

/** Parses Multus `daemon-config.json` `globalNamespaces` into a trimmed namespace list. */
export const parseGlobalNamespaces = (daemonConfig: string): string[] => {
  if (!daemonConfig) return EMPTY_ARRAY;

  try {
    const value = (JSON.parse(daemonConfig) as { globalNamespaces?: unknown }).globalNamespaces;

    return typeof value === 'string'
      ? value
          .split(',')
          .map((ns) => ns.trim())
          .filter(Boolean)
      : EMPTY_ARRAY;
  } catch {
    return EMPTY_ARRAY;
  }
};

const useNADAccessReview = (
  namespaces: string[],
  impersonate?: ImpersonateKind,
): [string[], boolean] => {
  const [loading, setLoading] = useState(true);
  const [allowedNamespaces, setAllowedNamespaces] = useState<string[]>([]);

  useEffect(() => {
    if (namespaces.length === 0) {
      setAllowedNamespaces([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchReviews = async (targetNamespaces: string[], targetImpersonate?: ImpersonateKind) =>
      Promise.allSettled(
        targetNamespaces.map((namespace) =>
          checkAccess(
            {
              ...nadListResourceTemplate,
              namespace,
            },
            targetImpersonate,
          ),
        ),
      )
        .then((results) => {
          // cancel also on namespaces or impersonate change
          if (cancelled || targetNamespaces !== namespaces || targetImpersonate !== impersonate)
            return;
          const allowed = results
            .map(
              (result) =>
                result.status === 'fulfilled' &&
                result.value?.status?.allowed &&
                result.value?.spec?.resourceAttributes?.namespace,
            )
            .filter(Boolean);
          setAllowedNamespaces(allowed as string[]);
          setLoading(false);
        })
        .catch((e) => {
          if (cancelled || targetNamespaces !== namespaces || targetImpersonate !== impersonate)
            return;
          networkConsole.warn('SelfSubjectAccessReview failed', e);
          // Default to enabling the action if the access review fails so that we
          // don't incorrectly block users from actions they can perform. The server
          // still enforces access control.
          setAllowedNamespaces([]);
          setLoading(false);
        });

    fetchReviews(namespaces, impersonate);

    return () => {
      cancelled = true;
    };
  }, [namespaces, impersonate]);

  // Avoid mutating state with .sort(), and avoid ''.split(',') === [''].
  const allowedKey = [...allowedNamespaces].filter(Boolean).sort().join(',');
  const stableAllowedNamespaces = useMemo(
    () => (allowedKey ? allowedKey.split(',') : EMPTY_ARRAY),
    [allowedKey],
  );

  return [stableAllowedNamespaces, loading];
};
