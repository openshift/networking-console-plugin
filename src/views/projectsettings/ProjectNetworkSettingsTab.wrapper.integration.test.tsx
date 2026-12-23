import React from 'react';

import { describe, expect, it } from '@jest/globals';
import { K8sResourceCommon } from '@openshift-console/dynamic-plugin-sdk';
import { render, screen } from '@testing-library/react';
import { GLOBAL_NAD_NAMESPACES } from '@utils/resources/nads/constants';
import { parseGlobalNamespaces } from '@utils/resources/nads/helpers';
import { getName, getNamespace } from '@utils/resources/shared';

import { apiPath } from '../../test/console-sdk-shim';
import { loadFixture } from '../../test/fixtures';
import { mockGet, mockList } from '../../test/msw';

import ProjectNetworkSettingsTab from './ProjectNetworkSettingsTab';

type NADList = {
  items: Array<{ metadata: { name: string; namespace: string } }>;
};

type MultusConfigMap = { data?: { 'daemon-config.json'?: string } };

const recordedNamespace = loadFixture<K8sResourceCommon>('projectsettings-namespace');
const recordedMultus = loadFixture<MultusConfigMap>('multus-daemon-config');
const recordedNADs = loadFixture<NADList>('projectsettings-nads');

const PROJECT = getName(recordedNamespace) ?? '';
const MULTUS = apiPath('', 'v1', 'configmaps', 'openshift-multus');
const NADS = (namespace: string) =>
  apiPath('k8s.cni.cncf.io', 'v1', 'network-attachment-definitions', namespace);
const NAMESPACES = apiPath('', 'v1', 'namespaces');

const recordedProject: K8sResourceCommon = {
  apiVersion: 'project.openshift.io/v1',
  kind: 'Project',
  metadata: {
    name: PROJECT,
  },
};

const nadsIn = (namespace: string) =>
  recordedNADs.items.filter((nad) => getNamespace(nad) === namespace);

const mockCluster = () => {
  mockGet(`${NAMESPACES}/${PROJECT}`, recordedNamespace);
  mockGet(`${MULTUS}/multus-daemon-config`, recordedMultus);
  mockList(NADS(PROJECT), nadsIn(PROJECT));
  const watchedNamespaces = new Set([
    ...GLOBAL_NAD_NAMESPACES,
    ...parseGlobalNamespaces(recordedMultus.data?.['daemon-config.json'] ?? ''),
  ]);
  for (const namespace of watchedNamespaces) {
    mockList(NADS(namespace), nadsIn(namespace));
  }
};

describe('ProjectNetworkSettingsTab wrapper', () => {
  it('watches the backing Namespace and renders the network settings form', async () => {
    mockCluster();
    render(<ProjectNetworkSettingsTab obj={recordedProject} />);

    expect(await screen.findByRole('heading', { name: 'Network Settings' })).toBeTruthy();
    expect((screen.getByLabelText('Show Pod network option') as HTMLInputElement).checked).toBe(
      true,
    );
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Pod network');
  });
});
