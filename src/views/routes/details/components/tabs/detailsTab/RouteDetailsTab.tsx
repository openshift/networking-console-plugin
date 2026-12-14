import React, { FC } from 'react';

import { RouteKind } from '@utils/types';
import { isEmpty } from '@utils/utils';
import NoRouteStatus from '@views/routes/details/components/tabs/detailsTab/components/NoRouteStatus';
import IngressStatusSection from '@views/routes/details/components/tabs/detailsTab/components/RouteIngressStatusSection/IngressStatusSection';
import TrafficSection from '@views/routes/details/components/tabs/detailsTab/components/TrafficSection/TrafficSection';
import ResourceObservability from '@views/topology/components/ResourceObservability';
import { extractRouteBackends } from '@views/topology/utils/serviceBackends';

import RouteDetailsSection from './components/RouteDetailsSection/RouteDetailsSection';
import TLSSettingsSection from './components/TLSSettingsSection/TLSSettingsSection';

type RouteDetailsTabProps = {
  obj: RouteKind;
};

const RouteDetailsTab: FC<RouteDetailsTabProps> = ({ obj: route }) => {
  const backendServices = route ? extractRouteBackends(route) : [];
  const { name, namespace } = route?.metadata ?? {};

  return (
    <>
      <RouteDetailsSection route={route} />
      <TLSSettingsSection route={route} />
      {!isEmpty(route?.spec?.alternateBackends) && <TrafficSection route={route} />}
      {isEmpty(route?.status?.ingress) ? <NoRouteStatus /> : <IngressStatusSection route={route} />}
      {name && namespace && backendServices.length > 0 && (
        <ResourceObservability
          backendServices={backendServices}
          resource={{ kind: 'Route', name, namespace }}
        />
      )}
    </>
  );
};

export default RouteDetailsTab;
