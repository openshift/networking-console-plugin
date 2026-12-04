import { K8sResourceCommon } from '@openshift-console/dynamic-plugin-sdk';
import { NetworkAttachmentDefinitionKind } from '@utils/resources/nads/types';

export type WorkloadAttachment = {
  binding?: string;
  interfaceName: string;
  nad?: NetworkAttachmentDefinitionKind;
  reference: string;
};

export type WorkerBridgeAttachment = {
  bridge: string;
  nodeName: string;
};

export type TopologyPathResource = {
  id: string;
  resource: K8sResourceCommon;
};
