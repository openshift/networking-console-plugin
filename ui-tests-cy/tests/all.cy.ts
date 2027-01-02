// Login must run first: every later spec reuses that browser session.
// eslint-disable-next-line simple-import-sort/imports
import './setup/login.cy.ts';

import './downstream/visit-pages.cy.ts';

// Suites follow the sidebar order of the Networking section (Services, Routes,
// Ingresses, Physical networks, NetworkPolicies, NetworkAttachmentDefinitions,
// UserDefinedNetworks). The topology suites run last so that the NADs, UDNs and
// CUDNs created by the other suites are present and the topology filters have
// enough instances to match.
import './downstream/services.cy.ts';
import './downstream/routes.cy.ts';
import './downstream/ingresses.cy.ts';
import './downstream/physical-networks.cy.ts';
import './downstream/net-policies.cy.ts';
import './downstream/nad-bridge.cy.ts';
import './downstream/nad-ovn.cy.ts';
import './downstream/nad-sriov.cy.ts';
import './downstream/nad-localnet.cy.ts';
import './downstream/udn.cy.ts';
import './downstream/topo-nads.cy.ts';
import './downstream/topo-cudn-udn.cy.ts';
import './downstream/topo-filters.cy.ts';
import './downstream/topo-drawer.cy.ts';
