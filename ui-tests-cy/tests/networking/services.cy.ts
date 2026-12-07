import { EXAMPLE, MINUTE, TEST_NS } from '../../utils/const/base';
import { checkActionMenu } from '../../views/actions';
import { createBtn } from '../../views/nad';
import { brCrumbItem, row } from '../../views/selector-common';

describe('Check Services page', () => {
  it('create Service with YAML', () => {
    cy.visit(`/k8s/ns/${TEST_NS}/services`);
    cy.checkTitle('Services', MINUTE);
    cy.byButtonText('Create Service').click();
    cy.get('#yaml').check();
    // Editor can mount before the YAML template loads; wait for actual content
    // or Create submits empty YAML ("No YAML content found").
    cy.get('[data-test="code-editor"]', { timeout: 30000 }).should('contain', 'Service');
    cy.get(createBtn).click();
    cy.checkTitle('EXAMPLE', MINUTE);
    checkActionMenu('Service');
    cy.contains(brCrumbItem, 'Services').find('a').eq(0).click();
    cy.contains(row, EXAMPLE, { timeout: MINUTE }).should('exist');
  });
});
