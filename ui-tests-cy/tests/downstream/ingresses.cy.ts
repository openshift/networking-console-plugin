import { EXAMPLE, MINUTE, TEST_NS } from '../../utils/const/base';
import { checkActionMenu } from '../../views/actions';
import { createBtn } from '../../views/nad';
import { brCrumbItem, deleteRowFromList, row } from '../../views/selector-common';

describe('Ingresses page', () => {
  it('create Ingress with YAML', () => {
    cy.visit(`/k8s/ns/${TEST_NS}/networking.k8s.io~v1~Ingress`);
    cy.checkTitle('Ingresses');
    cy.byButtonText('Create Ingress').click();
    // Editor can mount before the YAML template loads; wait for actual content
    // or Create submits empty YAML ("No YAML content found").
    cy.get('[data-test="code-editor"]', { timeout: 30000 }).should('contain', 'Ingress');
    cy.get(createBtn).click();
    cy.checkTitle(EXAMPLE);
    checkActionMenu('Ingress');
    cy.contains(brCrumbItem, 'Ingresses').find('a').eq(0).click();
    cy.contains(row, EXAMPLE, { timeout: 2 * MINUTE }).should('exist');
  });

  it('delete Ingress from the list', () => {
    cy.visit(`/k8s/ns/${TEST_NS}/networking.k8s.io~v1~Ingress`);
    cy.checkTitle('Ingresses');
    deleteRowFromList(EXAMPLE);
  });
});
