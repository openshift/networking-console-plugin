import React, { FC } from 'react';

import { NodeModel } from '@kubevirt-ui-ext/kubevirt-api/console';
import { getGroupVersionKindForModel, ResourceLink } from '@openshift-console/dynamic-plugin-sdk';
import {
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Label,
  LabelColor,
} from '@patternfly/react-core';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import { NodeNetworkConfigurationPolicyModel } from '@utils/models';
import { getNodeInterfaceEnactment } from '@utils/resources/nmstate/NodeNetworkConfigurationEnactments/selectors';
import { LINK_AGGREGATION } from '@utils/resources/nmstate/NodeNetworkStates/constants';
import { getVRFPorts } from '@utils/resources/nmstate/NodeNetworkStates/selectors';
import { getLabels, getName } from '@utils/resources/shared';
import {
  isNodeInterfaceSelected,
  useTopologyContext,
} from '@views/topology/context/TopologyContext';

import { getNodeInterfaceHostRole, getNodeInterfaceKind } from './utils/nodeInterfaceDrawerUtils';

const NodeInterfaceDetailsTab: FC = () => {
  const { t } = useNetworkingTranslation();
  const { resources, selectedNode } = useTopologyContext();

  if (!selectedNode || !isNodeInterfaceSelected(selectedNode)) return null;

  const iface = selectedNode.resource;
  const relatedResourceNames = [
    ...(iface.bridge?.port?.map((port) => port.name) ?? []),
    ...(iface[LINK_AGGREGATION]?.port ?? []),
    ...getVRFPorts(iface),
    ...(iface.vlan?.['base-iface'] ? [iface.vlan['base-iface']] : []),
  ];
  const enactment = getNodeInterfaceEnactment(
    resources?.nodeNetworkConfigurationEnactments ?? [],
    selectedNode.nodeName,
    iface.name,
  );
  const policyName = getLabels(enactment)?.['nmstate.io/policy'];
  const policy = resources?.nodeNetworkConfigurationPolicies.find(
    (item) => getName(item) === policyName,
  );
  const interfaceState = iface.state.toLowerCase();
  let interfaceStateLabel = t('Unknown');
  if (interfaceState === 'up') interfaceStateLabel = t('Up');
  else if (interfaceState === 'down') interfaceStateLabel = t('Down');

  return (
    <DescriptionList className="pf-v6-u-pt-md">
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Kind')}</DescriptionListTerm>
        <DescriptionListDescription>{getNodeInterfaceKind(iface, t)}</DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Status')}</DescriptionListTerm>
        <DescriptionListDescription>
          <Label
            color={selectedNode.isDerivedFromPolicy ? LabelColor.green : LabelColor.grey}
            isCompact
          >
            {selectedNode.isDerivedFromPolicy ? t('Configured') : t('Discovered')}
          </Label>
          <div className="pf-v6-u-mt-xs">{interfaceStateLabel}</div>
        </DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Host role')}</DescriptionListTerm>
        <DescriptionListDescription>
          {getNodeInterfaceHostRole(iface, t)}
        </DescriptionListDescription>
      </DescriptionListGroup>
      {selectedNode.nodeName && (
        <DescriptionListGroup>
          <DescriptionListTerm>{t('Worker node')}</DescriptionListTerm>
          <DescriptionListDescription>
            <ResourceLink
              groupVersionKind={getGroupVersionKindForModel(NodeModel)}
              name={selectedNode.nodeName}
              namespace={null}
            />
          </DescriptionListDescription>
        </DescriptionListGroup>
      )}
      {iface.description && (
        <DescriptionListGroup>
          <DescriptionListTerm>{t('Description')}</DescriptionListTerm>
          <DescriptionListDescription>{iface.description}</DescriptionListDescription>
        </DescriptionListGroup>
      )}
      {iface.mtu && (
        <DescriptionListGroup>
          <DescriptionListTerm>{t('MTU')}</DescriptionListTerm>
          <DescriptionListDescription>{iface.mtu}</DescriptionListDescription>
        </DescriptionListGroup>
      )}
      {iface['mac-address'] && (
        <DescriptionListGroup>
          <DescriptionListTerm>{t('MAC address')}</DescriptionListTerm>
          <DescriptionListDescription>{iface['mac-address']}</DescriptionListDescription>
        </DescriptionListGroup>
      )}
      <DescriptionListGroup>
        <DescriptionListTerm>{t('Managed by')}</DescriptionListTerm>
        <DescriptionListDescription>
          {policy ? (
            <ResourceLink
              groupVersionKind={getGroupVersionKindForModel(NodeNetworkConfigurationPolicyModel)}
              name={getName(policy)}
            />
          ) : (
            t('NMState discovery')
          )}
        </DescriptionListDescription>
      </DescriptionListGroup>
      {relatedResourceNames.length > 0 && (
        <DescriptionListGroup>
          <DescriptionListTerm>{t('Related resources')}</DescriptionListTerm>
          <DescriptionListDescription>{relatedResourceNames.join(', ')}</DescriptionListDescription>
        </DescriptionListGroup>
      )}
    </DescriptionList>
  );
};

export default NodeInterfaceDetailsTab;
