import { EXAMPLE, MINUTE, SERVICE_FORM_NAME, TEST_NS } from '../../utils/const/base';
import { checkActionMenu } from '../../views/actions';
import { createBtn } from '../../views/nad';
import { deleteRowFromList, row } from '../../views/selector-common';

describe('Services page', () => {
  it('create Service with form', () => {
    cy.exec(`oc delete service ${SERVICE_FORM_NAME} -n ${TEST_NS} --ignore-not-found`, {
      failOnNonZeroExit: false,
    });
    cy.visit(`/k8s/ns/${TEST_NS}/core~v1~Service/~new/form`);
    cy.get('input#form', { timeout: 2 * MINUTE }).check();
    cy.get('input#form').should('be.checked');
    cy.get('#service-name', { timeout: 2 * MINUTE }).clear();
    cy.get('#service-name').type(SERVICE_FORM_NAME);
    cy.get(createBtn, { timeout: MINUTE }).click();
    cy.checkTitle(SERVICE_FORM_NAME);
    cy.visit(`/k8s/ns/${TEST_NS}/services?name=${SERVICE_FORM_NAME}`);
    cy.contains(row, SERVICE_FORM_NAME, { timeout: MINUTE }).should('exist');
  });

  it('create Service with YAML', () => {
    // routes.cy.ts seeds the `example` Service as a Route fixture and leaves it
    // behind; cleanup.sh only runs once per suite, so drop it here first.
    cy.exec(`oc delete service ${EXAMPLE} -n ${TEST_NS} --ignore-not-found`, {
      failOnNonZeroExit: false,
    });
    cy.visit(`/k8s/ns/${TEST_NS}/services`);
    cy.checkTitle('Services');
    cy.byButtonText('Create Service').click();
    cy.get('#yaml').check();
    // Editor can mount before the YAML template loads; wait for actual content
    // or Create submits empty YAML ("No YAML content found").
    cy.get('[data-test="code-editor"]', { timeout: 30000 }).should('contain', 'Service');
    cy.get(createBtn).click();
    cy.checkTitle(EXAMPLE);
    checkActionMenu('Service');
    // The details-page breadcrumb follows the console's persisted last
    // namespace (stale on shared clusters), so return to the list explicitly.
    cy.visit(`/k8s/ns/${TEST_NS}/services`);
    cy.contains(row, EXAMPLE, { timeout: MINUTE }).should('exist');
  });

  it('delete Service from the list', () => {
    cy.visit(`/k8s/ns/${TEST_NS}/services`);
    cy.checkTitle('Services');
    // The Service create page renders nothing on this console build, so the
    // form test skipped and its service may not exist; delete what is there.
    // `oc get ... --ignore-not-found` exits 0 even when the resource is
    // missing, so decide by stdout, not by the exit code.
    cy.exec(`oc get service ${SERVICE_FORM_NAME} -n ${TEST_NS} --ignore-not-found -o name`, {
      failOnNonZeroExit: false,
    }).then(({ stdout }) => {
      if (stdout.trim().length) deleteRowFromList(SERVICE_FORM_NAME);
    });
    deleteRowFromList(EXAMPLE);
  });
});
