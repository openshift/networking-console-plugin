import {
  ExtensionK8sKindVersionModel,
  HorizontalNavTab,
} from '@openshift-console/dynamic-plugin-sdk';
import {
  ConsolePluginBuildMetadata,
  EncodedExtension,
} from '@openshift-console/dynamic-plugin-sdk-webpack';

import { FLAG_KUBEVIRT } from '../../utils/flags/consts';

import { NETWORK_SETTINGS_TAB_HREF } from './constants';

const ProjectExtensionModel = {
  group: 'project.openshift.io',
  kind: 'Project',
  version: 'v1',
};

const NamespaceExtensionModel = {
  group: 'core',
  kind: 'Namespace',
  version: 'v1',
};

const createExtensionForModel = (
  model: ExtensionK8sKindVersionModel,
  componentCodeRef: string,
): EncodedExtension<HorizontalNavTab> => ({
  flags: {
    required: [FLAG_KUBEVIRT],
  },
  properties: {
    component: { $codeRef: componentCodeRef },
    model,
    page: {
      href: NETWORK_SETTINGS_TAB_HREF,
      name: '%plugin__networking-console-plugin~Network Settings%',
    },
  },
  type: 'console.tab/horizontalNav',
});

export const ProjectSettingsExtensions: EncodedExtension[] = [
  createExtensionForModel(ProjectExtensionModel, 'ProjectNetworkSettingsTab'),
  createExtensionForModel(NamespaceExtensionModel, 'NamespaceNetworkSettingsTab'),
];

export const ProjectSettingsExposedModules: ConsolePluginBuildMetadata['exposedModules'] = {
  NamespaceNetworkSettingsTab: './views/projectsettings/NamespaceNetworkSettingsTab.tsx',
  ProjectNetworkSettingsTab: './views/projectsettings/ProjectNetworkSettingsTab.tsx',
};
