import { isEmpty } from 'lodash';

import { ClusterUserDefinedNetworkModel, UserDefinedNetworkModel } from '@utils/models';
import { getName, getNamespace } from '@utils/resources/shared';
import { FIXED_PRIMARY_UDN_NAME, LAYER2_TOPOLOGY } from '@utils/resources/udns/constants';
import {
  ClusterUserDefinedNetworkKind,
  UserDefinedNetworkKind,
  UserDefinedNetworkRole,
} from '@utils/resources/udns/types';
import { generateName } from '@utils/utils';

import { UDNForm } from './constants';

export const createUDN = (namespace?: string): UserDefinedNetworkKind => ({
  apiVersion: `${UserDefinedNetworkModel.apiGroup}/${UserDefinedNetworkModel.apiVersion}`,
  kind: UserDefinedNetworkModel.kind,
  metadata: {
    name: FIXED_PRIMARY_UDN_NAME,
    namespace,
  },
  spec: {
    layer2: {
      ipam: { lifecycle: 'Persistent' },
      role: UserDefinedNetworkRole.Primary,
      subnets: [''],
    },
    topology: LAYER2_TOPOLOGY,
  },
});

export const createClusterUDN = (name: string): ClusterUserDefinedNetworkKind => ({
  apiVersion: `${ClusterUserDefinedNetworkModel.apiGroup}/${ClusterUserDefinedNetworkModel.apiVersion}`,
  kind: ClusterUserDefinedNetworkModel.kind,
  metadata: {
    name,
  },
  spec: {
    namespaceSelector: { matchExpressions: [] },
    network: {
      layer2: {
        ipam: { lifecycle: 'Persistent' },
        role: UserDefinedNetworkRole.Primary,
        subnets: [''],
      },
      topology: LAYER2_TOPOLOGY,
    },
  },
});

export const getDefaultUDN = (isClusterUDN: boolean): UDNForm => {
  return isClusterUDN ? createClusterUDN(generateName('cluster-udn')) : createUDN();
};

export const udnRoleField = (isClusterUDN: boolean) =>
  isClusterUDN ? ('spec.network.layer2.role' as const) : ('spec.layer2.role' as const);

export const isUDNValid = (udn: UDNForm): boolean => {
  const clusterUDNConnected =
    !isEmpty(udn?.spec?.namespaceSelector?.matchExpressions) ||
    !isEmpty(udn?.spec?.namespaceSelector?.matchLabels);

  if (clusterUDNConnected || udn?.kind === ClusterUserDefinedNetworkModel.kind) {
    return clusterUDNConnected;
  }

  const isSecondary = udn?.spec?.layer2?.role === UserDefinedNetworkRole.Secondary;

  return !isEmpty(getNamespace(udn)) && (!isSecondary || !isEmpty(getName(udn)));
};
