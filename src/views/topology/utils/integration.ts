import type { K8sResourceCommon } from '@openshift-console/dynamic-plugin-sdk';
import { Model } from '@patternfly/react-topology';
import { ALL_NAMESPACES_KEY } from '@utils/constants';

import { getScopeNamespace, type NetworkingScope, type ResourceIdentity } from './integrationScope';

export { getScopeNamespace, type NetworkingScope, type ResourceIdentity } from './integrationScope';

export const networkTrafficNames = (
  qualifiedName: string,
  attachment?: K8sResourceCommon,
): string[] => {
  const clusterNetwork = attachment?.metadata?.ownerReferences?.find(
    ({ kind }) => kind === 'ClusterUserDefinedNetwork',
  );
  return clusterNetwork ? [qualifiedName, clusterNetwork.name] : [qualifiedName];
};

export const topologyPath = (scope: NetworkingScope): string => {
  const namespace = getScopeNamespace(scope);
  const project = namespace === ALL_NAMESPACES_KEY ? undefined : namespace;
  const root = project ? `/k8s/ns/${encodeURIComponent(project)}` : '/k8s/all-namespaces';
  const focus = scope.resource ?? (project ? { kind: 'Namespace', name: project } : undefined);
  const params = new URLSearchParams();
  if (focus) {
    params.set('focusKind', focus.kind);
    params.set('focusName', focus.name);
    if (focus.namespace) params.set('focusNamespace', focus.namespace);
  }
  return `${root}/networking-topology${params.size ? `?${params}` : ''}`;
};

export const clearTopologyFocus = (params: URLSearchParams): URLSearchParams => {
  const next = new URLSearchParams(params);
  next.delete('focusKind');
  next.delete('focusName');
  next.delete('focusNamespace');
  return next;
};

export const topologyFocusFromURL = (params: URLSearchParams): ResourceIdentity | undefined => {
  const kind = params.get('focusKind');
  const name = params.get('focusName');
  if (!kind || !name) return undefined;
  return { kind, name, namespace: params.get('focusNamespace') ?? undefined };
};

export const findFocusNode = (model: Model, focus: ResourceIdentity): string | undefined =>
  model.nodes?.find(({ data }) => {
    const resource = data?.resource;
    const kind = focus.kind === 'VirtualMachineInstance' ? 'VirtualMachine' : focus.kind;
    return (
      data?.resourceType === kind &&
      resource?.metadata?.name === focus.name &&
      (resource?.metadata?.namespace ?? undefined) === focus.namespace
    );
  })?.id;
