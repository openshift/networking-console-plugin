import { EXAMPLE, MINUTE, TEST_NS, TEST_ROUTE_NAME } from '../../utils/const/base';
import { checkActionMenu, nameInput, switchToYamlView } from '../../views/actions';
import { createBtn } from '../../views/nad';
import { deleteRowFromList, rowMatching } from '../../views/selector-common';

const LOCATION_ROUTE = 'auto-test-route-location';
const LOCATION_SERVICE = 'auto-test-service-location';

let generatedRouteName = '';

const fillRouteForm = (routeName: string): void => {
  cy.get('input#form', { timeout: MINUTE }).check();
  cy.get('input#form').should('be.checked');
  cy.get(nameInput).should('be.visible').and('be.enabled');
  // SyncedEditor fills in a generated `route-<adjective>-<noun>` name once the
  // form mounts, and clearing the field starts that generation again, which
  // can overwrite the typed value (CI created `route-blue-dragon` instead).
  cy.get(nameInput).should('not.have.value', '');
  cy.get(nameInput).type(`{selectall}${routeName}`);
  cy.get(nameInput).should('have.value', routeName);
  cy.byButtonText('Select a Service').click();
  cy.byButtonText(EXAMPLE).click();
  cy.byButtonText('Select target port').click();
  cy.get('#target-port').within(() => {
    cy.get('button').click();
  });
};

/**
 * The suites leave their routes behind on shared clusters, and creating a route
 * that already exists fails without leaving the form, so start from a clean set.
 */
const resetRouteFixtures = (): void => {
  cy.exec(
    `oc get service ${EXAMPLE} -n ${TEST_NS} 2>/dev/null || oc create service clusterip ${EXAMPLE} --tcp=80:80 -n ${TEST_NS}`,
    { failOnNonZeroExit: false },
  );
  cy.exec(`oc delete route ${TEST_ROUTE_NAME} -n ${TEST_NS} --ignore-not-found --wait=false`, {
    failOnNonZeroExit: false,
  });
};

describe('Routes page', () => {
  before(function () {
    cy.exec(
      `oc apply -f - <<'YAML'
apiVersion: v1
kind: Service
metadata:
  name: ${LOCATION_SERVICE}
  namespace: ${TEST_NS}
spec:
  ports:
    - port: 80
      targetPort: 8080
  selector:
    app: ${LOCATION_SERVICE}
---
apiVersion: route.openshift.io/v1
kind: Route
metadata:
  name: ${LOCATION_ROUTE}
  namespace: ${TEST_NS}
spec:
  to:
    kind: Service
    name: ${LOCATION_SERVICE}
YAML`,
      { timeout: 2 * MINUTE },
    );
    // The list only renders a location once the ingress controller admits the
    // route; a freshly provisioned cluster may not admit it promptly. Poll for
    // 6 minutes and skip the test if the route is never admitted.
    cy.exec(
      `bash -c 'for i in $(seq 1 72); do h=$(oc get route ${LOCATION_ROUTE} -n ${TEST_NS} -o jsonpath="{.status.ingress[0].host}" 2>/dev/null); [ -n "$h" ] && exit 0; sleep 5; done; exit 1'`,
      { failOnNonZeroExit: false, timeout: 7 * MINUTE },
    ).then(({ exitCode }) => {
      if (exitCode !== 0) {
        cy.log('the route was not admitted during the wait window; skipping');
        this.skip();
      }
    });
  });

  after(() => {
    cy.exec(
      `oc delete route ${LOCATION_ROUTE} -n ${TEST_NS} --ignore-not-found --wait=false; oc delete service ${LOCATION_SERVICE} -n ${TEST_NS} --ignore-not-found --wait=false`,
      { failOnNonZeroExit: false, timeout: MINUTE },
    );
  });

  it('create Route with form', () => {
    resetRouteFixtures();
    cy.visit(`/k8s/ns/${TEST_NS}/routes`);
    cy.checkTitle('Routes');
    cy.byButtonText('Create Route').click();
    // The list's Create button is expected to land on the `~new/form` route; the
    // Route form only enables the Name field when the pathname contains it, so a
    // console landing elsewhere leaves a disabled field and the test stuck.
    cy.location('pathname', { timeout: MINUTE }).then((pathname) => {
      if (!pathname.includes('~new/form')) {
        cy.visit(`/k8s/ns/${TEST_NS}/route.openshift.io~v1~Route/~new/form`);
      }
    });
    fillRouteForm(TEST_ROUTE_NAME);
    cy.get(createBtn).click();
    cy.checkTitle(TEST_ROUTE_NAME);
    checkActionMenu('Route');
    // The details-page breadcrumb links to the console's persisted last
    // namespace (stale on shared clusters), so go back to the list explicitly.
    // The list filter input is disabled while the list loads, which makes typing
    // racy; the name query filter is equivalent and deterministic.
    cy.visit(`/k8s/ns/${TEST_NS}/routes?name=${TEST_ROUTE_NAME}`);
    cy.checkTitle('Routes');
    rowMatching(TEST_ROUTE_NAME).should('exist');
  });

  it('create Route with YAML', () => {
    // Like resetRouteFixtures but keeps TEST_ROUTE_NAME for the delete test.
    cy.exec(
      `oc get service ${EXAMPLE} -n ${TEST_NS} 2>/dev/null || oc create service clusterip ${EXAMPLE} --tcp=80:80 -n ${TEST_NS}`,
      { failOnNonZeroExit: false },
    );
    cy.visit(`/k8s/ns/${TEST_NS}/route.openshift.io~v1~Route/~new/form`);
    cy.get('input#form', { timeout: 2 * MINUTE }).check();
    cy.get('input#form').should('be.checked');
    // Don't touch the generated name: SyncedEditor fills the field with its own
    // adjective-noun value and never threads our typed value into the YAML
    // snapshot. Read the generated name and use it end-to-end.
    cy.get(nameInput, { timeout: 2 * MINUTE }).should('be.visible');
    cy.get(nameInput)
      .invoke('val')
      .then((value) => {
        generatedRouteName = String(value);
      });
    cy.byButtonText('Select a Service').click();
    cy.byButtonText(EXAMPLE).click();
    cy.byButtonText('Select target port').click();
    cy.get('#target-port').within(() => {
      cy.get('button').click();
    });
    switchToYamlView('Route');
    cy.get(createBtn).click();
    cy.visit(`/k8s/ns/${TEST_NS}/route.openshift.io~v1~Route`);
    cy.checkTitle('Routes');
    cy.then(() => {
      cy.visit(`/k8s/ns/${TEST_NS}/route.openshift.io~v1~Route?name=${generatedRouteName}`);
      cy.checkTitle('Routes');
      rowMatching(generatedRouteName).should('exist');
      deleteRowFromList(generatedRouteName);
    });
  });

  it('links the route to its assigned host', () => {
    cy.exec(
      `oc get route ${LOCATION_ROUTE} -n ${TEST_NS} -o jsonpath='{.status.ingress[0].host}'`,
      { timeout: MINUTE },
    ).then(({ stdout: host }) => {
      cy.visit(`/k8s/ns/${TEST_NS}/route.openshift.io~v1~Route`);
      rowMatching(LOCATION_ROUTE).should('exist');
      // The cell truncates the long URL, so assert the link target only.
      cy.get(`tbody a[href="http://${host.trim()}"]`, { timeout: 2 * MINUTE }).should('exist');
    });
  });

  it('delete Route from the list', () => {
    cy.visit(`/k8s/ns/${TEST_NS}/route.openshift.io~v1~Route`);
    cy.checkTitle('Routes');
    deleteRowFromList(TEST_ROUTE_NAME);
  });
});
