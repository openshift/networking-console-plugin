import { MINUTE } from '../utils/const/base';

import { getPublicEnv } from './env';

declare global {
  namespace Cypress {
    interface Chainable {
      visitNAD(): void;
      visitPhysicalNetworks(): void;
      visitService(): void;
      visitUDN(): void;
    }
  }
}

Cypress.Commands.add('visitNAD', () => {
  const ns = getPublicEnv('TEST_NS') || 'cy-test-ns';
  cy.visit(`/k8s/ns/${ns}/k8s.cni.cncf.io~v1~NetworkAttachmentDefinition`);
  cy.checkTitle('NetworkAttachmentDefinitions', 3 * MINUTE);
});

Cypress.Commands.add('visitPhysicalNetworks', () => {
  cy.visit('/physical-networks');
  cy.checkTitle('Physical networks', 4 * MINUTE);
});

Cypress.Commands.add('visitUDN', () => {
  cy.visit('/k8s/all-namespaces/k8s.ovn.org~v1~UserDefinedNetwork');
  cy.checkTitle('UserDefinedNetworks', 3 * MINUTE);
  cy.byButtonText('Create').should('be.visible');
});

Cypress.Commands.add('visitService', () => {
  cy.visit('/k8s/all-namespaces/services');
  cy.checkTitle('Services', 3 * MINUTE);
});
