import { useMemo } from 'react';

import {
  modelToGroupVersionKind,
  NetworkAttachmentDefinitionModel,
  PodModel,
  VirtualMachineModel,
} from '@kubevirt-ui-ext/kubevirt-api/console';
import { IoK8sApiCoreV1Pod } from '@kubevirt-ui-ext/kubevirt-api/kubernetes';
import { V1VirtualMachine } from '@kubevirt-ui-ext/kubevirt-api/kubevirt';
import {
  V1beta1NodeNetworkConfigurationEnactment,
  V1beta1NodeNetworkConfigurationPolicy,
  V1beta1NodeNetworkState,
  V1NodeNetworkConfigurationPolicy,
} from '@kubevirt-ui-ext/kubevirt-api/nmstate';
import {
  K8sResourceCommon,
  useFlag,
  useK8sWatchResource,
  useK8sWatchResources,
} from '@openshift-console/dynamic-plugin-sdk';
import { ALL_NAMESPACES_KEY } from '@utils/constants';
import { FLAG_KUBEVIRT } from '@utils/flags/consts';
import useProjects from '@utils/hooks/useProjects/useProjects';
import {
  ClusterUserDefinedNetworkModelGroupVersionKind,
  NodeNetworkConfigurationEnactmentModelGroupVersionKind,
  NodeNetworkConfigurationPolicyModelGroupVersionKind,
  NodeNetworkStateModelGroupVersionKind,
  UserDefinedNetworkModelGroupVersionKind,
} from '@utils/models';
import { NetworkAttachmentDefinitionKind } from '@utils/resources/nads/types';
import { isVirtLauncherPod } from '@utils/resources/pods/selectors';
import { ClusterUserDefinedNetworkKind, UserDefinedNetworkKind } from '@utils/resources/udns/types';
import {
  podHasSecondaryNetworks,
  vmHasSecondaryNetworks,
} from '@views/topology/utils/filteringUtils';
import { ResourceIdentity } from '@views/topology/utils/integration';

export type NetworkTopologyResources = {
  clusterUserDefinedNetworks: ClusterUserDefinedNetworkKind[];
  networkAttachmentDefinitions: NetworkAttachmentDefinitionKind[];
  nodeNetworkConfigurationEnactments: V1beta1NodeNetworkConfigurationEnactment[];
  nodeNetworkConfigurationPolicies: V1NodeNetworkConfigurationPolicy[];
  nodeNetworkStates: V1beta1NodeNetworkState[];
  pods: IoK8sApiCoreV1Pod[];
  projects: K8sResourceCommon[];
  userDefinedNetworks: UserDefinedNetworkKind[];
  virtualMachines: V1VirtualMachine[];
};

type UseNetworkTopologyResourcesResult = {
  loaded: boolean;
  loadError: unknown;
  resources: NetworkTopologyResources;
};

const useNetworkTopologyResources = (
  activeNamespace: string,
  focus?: ResourceIdentity,
): UseNetworkTopologyResourcesResult => {
  const { kind: focusKind, name: focusName, namespace: focusNamespace } = focus ?? {};
  const [projects, projectsLoaded] = useProjects();
  const kubevirtEnabled = useFlag(FLAG_KUBEVIRT);

  const namespaceProperties = {
    ...(activeNamespace !== ALL_NAMESPACES_KEY && { namespace: activeNamespace }),
    namespaced: activeNamespace !== ALL_NAMESPACES_KEY,
  };

  const watchedResources = useK8sWatchResources({
    clusterUserDefinedNetworks: {
      groupVersionKind: ClusterUserDefinedNetworkModelGroupVersionKind,
      isList: true,
      ...namespaceProperties,
    },
    networkAttachmentDefinitions: {
      groupVersionKind: modelToGroupVersionKind(NetworkAttachmentDefinitionModel),
      isList: true,
      ...namespaceProperties,
    },
    nodeNetworkConfigurationEnactments: {
      groupVersionKind: NodeNetworkConfigurationEnactmentModelGroupVersionKind,
      isList: true,
      namespaced: false,
    },
    nodeNetworkConfigurationPolicies: {
      groupVersionKind: NodeNetworkConfigurationPolicyModelGroupVersionKind,
      isList: true,
      namespaced: false,
      optional: true,
    },
    nodeNetworkStates: {
      groupVersionKind: NodeNetworkStateModelGroupVersionKind,
      isList: true,
      namespaced: false,
    },
    pods: {
      groupVersionKind: modelToGroupVersionKind(PodModel),
      isList: true,
      ...namespaceProperties,
    },
    userDefinedNetworks: {
      groupVersionKind: UserDefinedNetworkModelGroupVersionKind,
      isList: true,
      ...namespaceProperties,
    },
  });
  const [virtualMachinesData, virtualMachinesLoaded, virtualMachinesLoadError] =
    useK8sWatchResource<V1VirtualMachine[]>(
      kubevirtEnabled
        ? {
            groupVersionKind: modelToGroupVersionKind(VirtualMachineModel),
            isList: true,
            ...namespaceProperties,
          }
        : null,
    );

  const loaded =
    Object.values(watchedResources).every((resource) => resource.loaded) &&
    projectsLoaded &&
    (!kubevirtEnabled || virtualMachinesLoaded);
  const loadError =
    Object.values(watchedResources).find((resource) => resource.loadError?.loadError) ??
    (kubevirtEnabled ? virtualMachinesLoadError : undefined);

  const filteredPods = useMemo(() => {
    const pods = (watchedResources.pods.data ?? []) as IoK8sApiCoreV1Pod[];
    return pods.filter(
      (pod) =>
        !isVirtLauncherPod(pod) &&
        (podHasSecondaryNetworks(pod) ||
          (focusKind === 'Pod' &&
            pod.metadata?.name === focusName &&
            pod.metadata?.namespace === focusNamespace)),
    );
  }, [watchedResources.pods.data, focusKind, focusName, focusNamespace]);

  const filteredVMs = useMemo(() => {
    if (!kubevirtEnabled) return [];

    const vms = virtualMachinesData ?? [];
    return vms.filter(
      (vm) =>
        vmHasSecondaryNetworks(vm) ||
        (['VirtualMachine', 'VirtualMachineInstance'].includes(focusKind ?? '') &&
          vm.metadata?.name === focusName &&
          vm.metadata?.namespace === focusNamespace),
    );
  }, [kubevirtEnabled, virtualMachinesData, focusKind, focusName, focusNamespace]);

  const resources: NetworkTopologyResources = {
    clusterUserDefinedNetworks: watchedResources.clusterUserDefinedNetworks
      .data as ClusterUserDefinedNetworkKind[],
    networkAttachmentDefinitions: watchedResources.networkAttachmentDefinitions
      .data as NetworkAttachmentDefinitionKind[],
    nodeNetworkConfigurationEnactments: watchedResources.nodeNetworkConfigurationEnactments
      .data as V1beta1NodeNetworkConfigurationEnactment[],
    nodeNetworkConfigurationPolicies: watchedResources.nodeNetworkConfigurationPolicies
      .data as V1beta1NodeNetworkConfigurationPolicy[],
    nodeNetworkStates: watchedResources.nodeNetworkStates.data as V1beta1NodeNetworkState[],
    pods: filteredPods,
    projects: projects || [],
    userDefinedNetworks: watchedResources.userDefinedNetworks.data as UserDefinedNetworkKind[],
    virtualMachines: filteredVMs,
  };

  return {
    loaded,
    loadError,
    resources,
  };
};

export default useNetworkTopologyResources;
