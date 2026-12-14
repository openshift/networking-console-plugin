import { useMemo } from 'react';

import { Action, ExtensionHook } from '@openshift-console/dynamic-plugin-sdk';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import {
  getScopeNamespace,
  NetworkingScope,
  topologyPath,
} from '@views/topology/utils/integration';
import { CONFIGURATION_RESOURCE_KINDS } from '@views/topology/utils/integrationExtensions';

export const useNetObservConfigurationActions: ExtensionHook<Action[], NetworkingScope> = (
  scope,
) => {
  const { t } = useNetworkingTranslation();
  const namespace = getScopeNamespace(scope);
  const resource = scope.resource;
  const focus =
    resource && CONFIGURATION_RESOURCE_KINDS.some((kind) => kind === resource.kind)
      ? resource
      : undefined;
  const href = namespace || focus ? topologyPath({ namespace, resource: focus }) : undefined;
  const actions = useMemo<Action[]>(
    () =>
      href
        ? [
            {
              cta: { href },
              id: 'open-network-configuration',
              label: t('View in Network Configuration'),
            },
          ]
        : [],
    [href, t],
  );

  return [actions, true, undefined];
};
