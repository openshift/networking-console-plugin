import { modelToGroupVersionKind, NamespaceModel } from '@kubevirt-ui-ext/kubevirt-api/console';

export const namespaceWatchResource = (name: string) => ({
  groupVersionKind: modelToGroupVersionKind(NamespaceModel),
  isList: false,
  name,
  namespaced: false,
});
