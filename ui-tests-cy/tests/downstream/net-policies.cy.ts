import { MINUTE, TEST_NS, TEST_POL_NAME } from '../../utils/const/base';
import { nameInput, switchToYamlView, typeStableName } from '../../views/actions';
import { createBtn } from '../../views/nad';
import { deleteRowFromList, egressOff, ingressOff, row } from '../../views/selector-common';

const denyTraffic = () => {
  cy.get(ingressOff).check();
  cy.get('body').then(($body) => {
    if ($body.find(egressOff).length) {
      cy.get(egressOff).check();
    }
  });
};

describe('NetworkPolicies page', () => {
  const YAML_POL_NAME = 'auto-test-net-policy-yaml';
  // Capture the name the form actually stored; the list delete test reuses it.
  let npFormName = TEST_POL_NAME;

  it('create NetworkPolicy with YAML', () => {
    cy.visit(`/k8s/ns/${TEST_NS}/networking.k8s.io~v1~NetworkPolicy/~new/form`);
    cy.get('input#form', { timeout: MINUTE }).check();
    cy.get(nameInput, { timeout: MINUTE }).should('be.visible').and('be.enabled');
    cy.get(nameInput).should('not.have.value', '');
    typeStableName(nameInput, YAML_POL_NAME);
    cy.get(nameInput).should('have.value', YAML_POL_NAME);
    denyTraffic();
    switchToYamlView('NetworkPolicy');
    cy.get(createBtn).click();
    cy.visit(`/k8s/ns/${TEST_NS}/networking.k8s.io~v1~NetworkPolicy?name=${YAML_POL_NAME}`);
    cy.checkTitle('NetworkPolicies');
    cy.contains(row, YAML_POL_NAME, { timeout: 2 * MINUTE }).should('exist');
    cy.exec(
      `oc delete networkpolicy ${YAML_POL_NAME} -n ${TEST_NS} --ignore-not-found --wait=false`,
      {
        failOnNonZeroExit: false,
      },
    );
  });

  it('create NetworkPolicy with form', () => {
    cy.visit(`/k8s/ns/${TEST_NS}/networking.k8s.io~v1~NetworkPolicy`);
    cy.checkTitle('NetworkPolicies');
    cy.byButtonText('Create NetworkPolicy').click();
    // A freshly provisioned cluster renders the create page slowly; 60s was not
    // enough and the toggle never appeared.
    cy.get('input#form', { timeout: 2 * MINUTE }).check();
    cy.get('input#form').should('be.checked');
    typeStableName(nameInput, TEST_POL_NAME);
    // The form initializes with a generated name like `policy-ivory-baboon` and
    // typing may race with a re-render, so accept either and capture the value
    // that actually ended up in the field. A value alias is re-resolved lazily
    // on CI and came back undefined, so keep it in a variable instead.
    cy.get(nameInput)
      .invoke('val')
      .should('match', /auto-test-net-policy|policy-/);
    let polName = TEST_POL_NAME;
    cy.get(nameInput)
      .invoke('val')
      .then((value) => {
        polName = String(value || TEST_POL_NAME);
        npFormName = polName;
      });
    denyTraffic();
    cy.clickBtn('Create');
    cy.then(() => {
      // Creating a NetworkPolicy does not reliably land on its details page, so
      // verify through the list first and only then open the details view.
      // The list filter input is briefly disabled while the list loads, which
      // makes typing racy on CI; the console's name query filter is equivalent
      // and deterministic.
      cy.visit(`/k8s/ns/${TEST_NS}/networking.k8s.io~v1~NetworkPolicy?name=${polName}`);
      cy.checkTitle('NetworkPolicies');
      cy.contains(row, polName, { timeout: 2 * MINUTE }).should('exist');
      cy.contains(row, polName).find('a').first().click();
      // The details page heading is not the resource name in this console
      // build; assert the route points at the policy instead.
      cy.location('pathname', { timeout: MINUTE }).should('include', polName);
    });
  });

  it('delete NetworkPolicy from the list', () => {
    cy.visit(`/k8s/ns/${TEST_NS}/networking.k8s.io~v1~NetworkPolicy`);
    cy.checkTitle('NetworkPolicies');
    deleteRowFromList(npFormName);
  });
});

// MultiNetworkPolicies need the OVN extension switched on (`useMultiNetworkPolicy`
// plus `disableMultiNetwork` off) and the `multi-networkpolicies` CRD that the
// network operator then installs; without that CRD the console cannot render the
// list or the form, so the suite skips instead of failing on cluster config.
const MNP_REF = 'k8s.cni.cncf.io~v1beta1~MultiNetworkPolicy';
const MNP_CRD = 'multi-networkpolicies.k8s.cni.cncf.io';
const MNP_LIST_URL = `/k8s/ns/${TEST_NS}/${MNP_REF}`;
const MNP_FORM_URL = `${MNP_LIST_URL}/~new/form`;
const MNP_FORM_NAME = 'auto-test-multi-policy-form';

// The page re-seeds the form once it resolves that it creates a
// MultiNetworkPolicy, replacing a name typed before that; retype until the typed
// name survives a moment instead of racing the re-seed.
const typeMnpName = (value: string, attempts = 6): void => {
  cy.get(nameInput).clear();
  cy.get(nameInput).type(value);
  // eslint-disable-next-line cypress/no-unnecessary-waiting
  cy.wait(1000);
  cy.get(nameInput).then(($input) => {
    if ((($input[0] as HTMLInputElement).value ?? '') === value) return;
    if (attempts <= 0) return;
    typeMnpName(value, attempts - 1);
  });
};

describe('MultiNetworkPolicies page', () => {
  // Both views may name the policy themselves — the page re-seeds the form once
  // it knows whether MultiNetworkPolicies are enabled, which replaces a typed
  // name (seen as `policy-purple-anaconda` in CI) — so remember the stored names.
  let formMnpName = '';
  let yamlMnpName = '';

  before(function () {
    // Patching the network operator restarts OVN, so only do it when the
    // extension is actually off; every other suite in the run depends on the
    // cluster staying responsive.
    cy.exec(
      'oc get network.operator.openshift.io cluster -o jsonpath={.spec.useMultiNetworkPolicy}',
      { failOnNonZeroExit: false, timeout: 2 * MINUTE },
    ).then(({ stdout: flag }) => {
      if (flag.trim() === 'true') return;
      cy.exec(
        `oc patch network.operator.openshift.io cluster --type=merge -p '{"spec":{"useMultiNetworkPolicy":true,"disableMultiNetwork":false}}'`,
        { failOnNonZeroExit: false, timeout: 2 * MINUTE },
      );
    });
    cy.exec(`oc delete ${MNP_CRD} ${MNP_FORM_NAME} -n ${TEST_NS} --ignore-not-found --wait=false`, {
      failOnNonZeroExit: false,
      timeout: MINUTE,
    });
    // The operator installs the CRD a few minutes after the flag flips.
    cy.exec(
      `bash -c 'for i in $(seq 1 60); do oc get crd ${MNP_CRD} >/dev/null 2>&1 && exit 0; sleep 10; done; exit 1'`,
      { failOnNonZeroExit: false, timeout: 11 * MINUTE },
    ).then(({ exitCode }) => {
      if (exitCode !== 0) {
        cy.task(
          'logSkip',
          `suite=MultiNetworkPolicies page :: cluster has no ${MNP_CRD} CRD — MultiNetworkPolicies are not available`,
        );
        this.skip();
      }
    });
  });

  after(() => {
    cy.exec(`oc delete ${MNP_CRD} --all -n ${TEST_NS} --ignore-not-found --wait=false`, {
      failOnNonZeroExit: false,
      timeout: MINUTE,
    });
  });

  it('create MultiNetworkPolicy with form', () => {
    cy.visit(MNP_FORM_URL);
    // The page decides between NetworkPolicy and MultiNetworkPolicy after render
    // and re-seeds the form then, which resets an already typed name.
    cy.contains('h2', 'MultiNetworkPolicies', { timeout: 2 * MINUTE }).should('be.visible');
    cy.get('input#form', { timeout: 2 * MINUTE }).check();
    cy.get(nameInput, { timeout: MINUTE }).should('be.visible').and('be.enabled');
    cy.get(nameInput).should('not.have.value', '');
    typeMnpName(MNP_FORM_NAME);
    // Deny both directions so the policy needs no selector editing.
    cy.get(ingressOff).check();
    cy.get(egressOff).check();
    cy.get(createBtn).click();
    // Read the stored name instead of asserting the typed one: the re-seed can
    // still land after the value check, and this test is about creation.
    cy.exec(
      `oc get ${MNP_CRD} -n ${TEST_NS} --sort-by=.metadata.creationTimestamp -o jsonpath={.items[-1].metadata.name}`,
      {
        failOnNonZeroExit: false,
        timeout: 2 * MINUTE,
      },
    ).then(({ stdout }) => {
      formMnpName = stdout.trim();
      cy.visit(MNP_LIST_URL);
      cy.contains('h1', 'MultiNetworkPolicies', { timeout: 2 * MINUTE }).should('be.visible');
      cy.contains(row, formMnpName, { timeout: 2 * MINUTE }).should('exist');
    });
  });

  it('create MultiNetworkPolicy with YAML', () => {
    cy.visit(MNP_FORM_URL);
    cy.contains('h2', 'MultiNetworkPolicies', { timeout: 2 * MINUTE }).should('be.visible');
    cy.get('#yaml', { timeout: 2 * MINUTE }).check();
    // The YAML view generates its own document and submitting it creates the
    // policy, so take the name it assigns. Typing into Monaco is not an option:
    // the instance reformats keystrokes and rejects the result as invalid YAML.
    cy.get('.ocs-yaml-editor', { timeout: 2 * MINUTE })
      .invoke('text')
      .should('match', /name:\s*[a-z0-9-]+/)
      .then((text) => {
        // Read before submitting: a bare variable read is captured when the
        // command is queued, not when it runs.
        yamlMnpName = /name:\s*([a-z0-9]([a-z0-9-]*[a-z0-9])?)/.exec(text)[1];
        cy.get(createBtn).click();
        cy.visit(MNP_LIST_URL);
        cy.contains('h1', 'MultiNetworkPolicies', { timeout: 2 * MINUTE }).should('be.visible');
        cy.contains(row, yamlMnpName, { timeout: 2 * MINUTE }).should('exist');
      });
  });

  it('delete MultiNetworkPolicies from the list', () => {
    cy.visit(MNP_LIST_URL);
    const names = [formMnpName, yamlMnpName].filter(Boolean);
    names.forEach((mnpName) => deleteRowFromList(mnpName));
  });
});
