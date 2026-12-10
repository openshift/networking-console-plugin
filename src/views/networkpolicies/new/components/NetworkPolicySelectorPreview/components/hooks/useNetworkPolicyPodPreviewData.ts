import { useMemo } from 'react';

import { PodModel, ProjectModel } from '@kubevirt-ui-ext/kubevirt-api/console';
import type { IoK8sApiCoreV1Pod } from '@kubevirt-ui-ext/kubevirt-api/kubernetes';
import {
  K8sResourceCommon,
  Selector,
  useActiveNamespace,
  useK8sWatchResource,
} from '@openshift-console/dynamic-plugin-sdk';
import { safeSelector, selectorError } from '@utils/utils/selector';

type UseNetworkPolicyPodPreviewDataArgs = {
  namespace?: string;
  namespaceSelector?: string[][];
  podSelector: string[][];
};

type UseNetworkPolicyPodPreviewDataReturnValues = {
  error: string;
  loaded: boolean;
  namespaces: K8sResourceCommon[];
  pods: IoK8sApiCoreV1Pod[];
  safeNsSelector: Selector;
  safePodSelector: Selector;
};

type UseNetworkPolicyPodPreviewData = (
  args: UseNetworkPolicyPodPreviewDataArgs,
) => UseNetworkPolicyPodPreviewDataReturnValues;

const useNetworkPolicyPodPreviewData: UseNetworkPolicyPodPreviewData = ({
  namespace: policyNamespace,
  namespaceSelector,
  podSelector,
}) => {
  const [activeNamespace] = useActiveNamespace();
  const namespace = policyNamespace ?? activeNamespace;

  const [safeNsSelector, offendingNsSelector] = useMemo(
    () => safeSelector(namespaceSelector),
    [namespaceSelector],
  );

  const [safePodSelector, offendingPodSelector] = useMemo(
    () => safeSelector(podSelector),
    [podSelector],
  );

  // When a namespace selector is present (cross-namespace peers), list pods
  // cluster-wide and let the preview filter by matched namespaces.
  // Otherwise keep the preview scoped to the policy/active namespace.
  const [pods, loadedPods, podsError] = useK8sWatchResource<IoK8sApiCoreV1Pod[]>(
    namespaceSelector
      ? {
          isList: true,
          kind: PodModel.kind,
          selector: safePodSelector,
        }
      : {
          isList: true,
          kind: PodModel.kind,
          namespace,
          selector: safePodSelector,
        },
  );

  const [namespaces, loadedNamespaces, namespacesError] = useK8sWatchResource<K8sResourceCommon[]>({
    isList: true,
    kind: ProjectModel.kind,
    selector: safeNsSelector,
  });

  return {
    error:
      selectorError(offendingPodSelector || offendingNsSelector) || podsError || namespacesError,
    loaded: loadedPods && loadedNamespaces,
    namespaces,
    pods,
    safeNsSelector,
    safePodSelector,
  };
};

export default useNetworkPolicyPodPreviewData;
