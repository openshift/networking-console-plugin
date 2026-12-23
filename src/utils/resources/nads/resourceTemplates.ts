import {
  ConfigMapModel,
  modelToGroupVersionKind,
  NetworkAttachmentDefinitionModel,
} from '@kubevirt-ui-ext/kubevirt-api/console';
import { K8sVerb } from '@openshift-console/dynamic-plugin-sdk';

import { MULTUS_DAEMON_CONFIG_NAME, OPENSHIFT_MULTUS_NS } from './constants';

export const multusDaemonConfigResource = {
  group: ConfigMapModel.apiGroup,
  name: MULTUS_DAEMON_CONFIG_NAME,
  namespace: OPENSHIFT_MULTUS_NS,
  resource: ConfigMapModel.plural,
  verb: 'get' as K8sVerb,
};

export const multusDaemonConfigWatchResource = {
  groupVersionKind: modelToGroupVersionKind(ConfigMapModel),
  isList: false,
  name: MULTUS_DAEMON_CONFIG_NAME,
  namespace: OPENSHIFT_MULTUS_NS,
  namespaced: true,
};

export const nadListResourceTemplate = {
  group: NetworkAttachmentDefinitionModel.apiGroup,
  resource: NetworkAttachmentDefinitionModel.plural,
  verb: 'list' as K8sVerb,
};

export const nadListWatchResourceTemplate = {
  groupVersionKind: modelToGroupVersionKind(NetworkAttachmentDefinitionModel),
  isList: true,
  namespaced: true,
};
