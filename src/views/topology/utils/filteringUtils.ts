import { IoK8sApiCoreV1Pod } from '@kubevirt-ui-ext/kubevirt-api/kubernetes';
import { V1VirtualMachine } from '@kubevirt-ui-ext/kubevirt-api/kubevirt';
import { getPodNADReferences, getPodNetworkAttachments } from '@utils/resources/nads/selectors';
import { getNamespace } from '@utils/resources/shared';
import { getUDNNADNameCandidates, isClusterUDN, UDNResource } from '@utils/resources/udns/helper';
import { getInterfaces, getNetworks } from '@utils/resources/vm/selectors';
import { L2_BRIDGE_BINDING_NAME } from '@views/topology/utils/constants';

export const podHasSecondaryNetworks = (pod: IoK8sApiCoreV1Pod): boolean =>
  getPodNetworkAttachments(pod).length > 0;

export const vmHasSecondaryNetworks = (vm: V1VirtualMachine): boolean => {
  const interfaces = getInterfaces(vm);
  const hasL2BridgeBinding = interfaces.some(
    (iface) => iface?.binding?.name === L2_BRIDGE_BINDING_NAME,
  );
  const hasMultusNetwork = getNetworks(vm).some((network) => Boolean(network.multus?.networkName));

  return hasL2BridgeBinding || hasMultusNetwork;
};

/**
 * Check if a Pod uses a UDN or ClusterUDN
 */
export const podUsesUDN = (pod: IoK8sApiCoreV1Pod, udn: UDNResource): boolean => {
  const udnNamespace = getNamespace(udn);
  const nadCandidates = getUDNNADNameCandidates(udn);
  const podNADRefs = getPodNADReferences(pod);

  return podNADRefs.some((nadRef) => {
    const [refNamespace, refName] = nadRef.split('/');

    if (!nadCandidates.includes(refName)) {
      return false;
    }

    if (isClusterUDN(udn)) {
      return true;
    }

    return refNamespace === udnNamespace;
  });
};
