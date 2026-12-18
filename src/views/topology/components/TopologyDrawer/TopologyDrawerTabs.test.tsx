import React from 'react';

import { expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import TopologyDrawerTabs from './TopologyDrawerTabs';

jest.mock('react-router', () => ({
  Link: ({ children, to }) => <a href={to}>{children}</a>,
}));

jest.mock('@patternfly/react-core', () => ({
  DrawerColorVariant: { secondary: 'secondary' },
  DrawerPanelBody: ({ children }) => <div>{children}</div>,
  DrawerSection: ({ children }) => <div>{children}</div>,
  Stack: ({ children }) => <div>{children}</div>,
  StackItem: ({ children }) => <div>{children}</div>,
  Tab: ({ eventKey, onSelect, title }) => (
    <button onClick={(event) => onSelect(event, eventKey)} role="tab" type="button">
      {title}
    </button>
  ),
  Tabs: ({ children, onSelect }) => (
    <div role="tablist">{children.map((child) => React.cloneElement(child, { onSelect }))}</div>
  ),
}));

jest.mock('@utils/hooks/useNetworkingTranslation', () => ({
  useNetworkingTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@openshift-console/dynamic-plugin-sdk', () => ({
  ActionServiceProvider: ({ children }) =>
    children({ actions: [{ cta: { href: '/audit' }, id: 'audit-link', label: 'Open audit log' }] }),
  useResolvedExtensions: (matches) => [
    [
      {
        properties: { component: () => <span>Traffic preview</span>, id: 'network-traffic' },
        type: 'netobserv.topology/observability-card',
      },
      {
        properties: { component: () => <span>Audit summary</span>, id: 'other-plugin.summary' },
        type: 'networking.topology/card',
      },
      {
        properties: {
          component: ({ resource }) => <span>Audit for {resource.name}</span>,
          id: 'other-plugin.audit',
          kinds: ['Namespace'],
          title: 'Audit',
        },
        type: 'networking.topology/tab',
      },
      {
        properties: {
          component: () => null,
          id: 'other-plugin.pod',
          kinds: ['Pod'],
          title: 'Pod audit',
        },
        type: 'networking.topology/tab',
      },
    ].filter(matches),
  ],
}));

it('shows a third-party tab and link alongside the built-in content and cards', () => {
  render(
    <TopologyDrawerTabs
      scope={{ resource: { kind: 'Namespace', name: 'demo' } }}
      tabs={[
        { content: <span>Built-in content</span>, id: 'configuration', title: 'Configuration' },
      ]}
    />,
  );

  expect(screen.getByText('Built-in content')).toBeTruthy();
  expect(screen.queryByRole('tab', { name: 'Pod audit' })).toBeNull();
  fireEvent.click(screen.getByRole('tab', { name: 'Observability' }));
  expect(screen.getByText('Traffic preview')).toBeTruthy();
  expect(screen.getByText('Audit summary')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Open audit log' }).getAttribute('href')).toBe('/audit');
  fireEvent.click(screen.getByRole('tab', { name: 'Audit' }));
  expect(screen.getByText('Audit for demo')).toBeTruthy();
});
