import { ActionProvider, HrefNavItem, RoutePage } from '@openshift-console/dynamic-plugin-sdk';
import {
  ConsolePluginBuildMetadata,
  EncodedExtension,
} from '@openshift-console/dynamic-plugin-sdk-webpack';

import {
  CONFIGURATION_PANEL,
  CONFIGURATION_RESOURCE_KINDS,
  ConfigurationPanel,
  NETOBSERV_LINKS,
} from './utils/integrationExtensions';

export const TopologyExtensions: EncodedExtension[] = [
  {
    properties: {
      component: { $codeRef: 'Topology' },
      exact: true,
      path: [`/k8s/ns/:ns/networking-topology`, '/k8s/all-namespaces/networking-topology'],
    },
    type: 'console.page/route',
  } as EncodedExtension<RoutePage>,
  {
    properties: {
      dataAttributes: {
        'data-quickstart-id': 'qs-nav-configuration-topology',
        'data-test-id': 'configuration-topology-nav-item',
      },
      href: 'networking-topology',
      id: 'network-configuration-topology',
      insertBefore: 'services',
      // t('Network Configuration')
      name: '%plugin__networking-console-plugin~Network Configuration%',
      perspective: 'admin',
      prefixNamespaced: true,
      section: 'networking',
    },
    type: 'console.navigation/href',
  } as EncodedExtension<HrefNavItem>,
  {
    properties: {
      contextId: NETOBSERV_LINKS,
      provider: { $codeRef: 'netobservConfigurationActions.useNetObservConfigurationActions' },
    },
    type: 'console.action/provider',
  } as EncodedExtension<ActionProvider>,
  {
    properties: {
      component: { $codeRef: 'TopologyConfigurationPanel' },
      kinds: [...CONFIGURATION_RESOURCE_KINDS],
      supportsNamespace: true,
    },
    type: CONFIGURATION_PANEL,
  } as EncodedExtension<ConfigurationPanel>,
];

export const TopologyExposedModules: ConsolePluginBuildMetadata['exposedModules'] = {
  netobservConfigurationActions: './views/topology/hooks/useNetObservConfigurationActions.ts',
  Topology: './views/topology/TopologyPage.tsx',
  TopologyConfigurationPanel: './views/topology/components/TopologyConfigurationPanel.tsx',
};
