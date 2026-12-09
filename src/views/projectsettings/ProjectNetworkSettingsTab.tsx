import React, { FC } from 'react';
import { connect } from 'react-redux';

import { K8sResourceCommon, useK8sWatchResource } from '@openshift-console/dynamic-plugin-sdk';
import { impersonateStateToProps } from '@openshift-console/dynamic-plugin-sdk/lib/app/core/reducers/coreSelectors';
import { ImpersonateKind } from '@openshift-console/dynamic-plugin-sdk/lib/app/redux-types';
import { Alert, AlertVariant, PageSection } from '@patternfly/react-core';
import Loading from '@utils/components/Loading/Loading';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import { getName } from '@utils/resources/shared';

import NamespaceNetworkSettingsTab from './NamespaceNetworkSettingsTab';
import { namespaceWatchResource } from './resourceTemplates';

type ProjectNetworkSettingsTabProps = {
  impersonate?: ImpersonateKind;
  obj: K8sResourceCommon;
};

/**
 * Project details pass a Project object, but network settings annotations live on the
 * backing Namespace. Watch that Namespace and render the shared Namespace form.
 */
const ProjectNetworkSettingsTab: FC<ProjectNetworkSettingsTabProps> = ({
  impersonate,
  obj: project,
}) => {
  const { t } = useNetworkingTranslation();
  const name = getName(project) ?? '';
  const [namespace, loaded, error] = useK8sWatchResource<K8sResourceCommon>(
    name ? namespaceWatchResource(name) : null,
  );

  if (!loaded) {
    return <Loading />;
  }

  if (error || !namespace) {
    return (
      <PageSection>
        <Alert isInline title={t('Error')} variant={AlertVariant.danger}>
          {error?.message || t('Error')}
        </Alert>
      </PageSection>
    );
  }

  return <NamespaceNetworkSettingsTab impersonate={impersonate} obj={namespace} />;
};

export default connect(impersonateStateToProps)(ProjectNetworkSettingsTab);
