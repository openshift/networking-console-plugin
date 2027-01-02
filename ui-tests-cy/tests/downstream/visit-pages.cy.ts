import { MINUTE } from '../../utils/const/base';

// Every page the Networking section links to, in the order the sidebar shows
// them. Titles that are not the nav label (Topology) get a path assertion only.
const PAGES: { label: string; pathSuffix: string; title?: string }[] = [
  {
    label: 'Network Configuration',
    pathSuffix: '/networking-topology',
    title: 'Network configuration',
  },
  { label: 'Services', pathSuffix: 'core~v1~Service', title: 'Services' },
  { label: 'Routes', pathSuffix: 'route.openshift.io~v1~Route', title: 'Routes' },
  { label: 'Ingresses', pathSuffix: 'networking.k8s.io~v1~Ingress', title: 'Ingresses' },
  { label: 'Physical networks', pathSuffix: '/physical-networks', title: 'Physical networks' },
  {
    label: 'NetworkPolicies',
    pathSuffix: 'networking.k8s.io~v1~NetworkPolicy',
    title: 'NetworkPolicies',
  },
  {
    label: 'NetworkAttachmentDefinitions',
    pathSuffix: 'k8s.cni.cncf.io~v1~NetworkAttachmentDefinition',
    title: 'NetworkAttachmentDefinitions',
  },
  {
    label: 'UserDefinedNetworks',
    pathSuffix: 'k8s.ovn.org~v1~UserDefinedNetwork',
    title: 'UserDefinedNetworks',
  },
];

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

describe('Visit networking pages', () => {
  before(() => {
    // Ensure console is loaded and nav is available
    cy.visit('/');
    cy.get('#page-sidebar', { timeout: 3 * MINUTE }).should('be.visible');
    // Navigation sections render collapsed; clickNavLink expands the owning one.
    cy.get('#page-sidebar').contains('Networking', { timeout: MINUTE }).should('be.visible');
  });

  PAGES.forEach(({ label, pathSuffix, title }) => {
    it(`visits the ${label} page`, () => {
      cy.clickNavLink(['Networking', label]);
      cy.location('pathname', { timeout: MINUTE }).should(
        'match',
        new RegExp(`${escapeRegExp(pathSuffix)}$`),
      );
      if (title) cy.checkTitle(title);
    });
  });
});
