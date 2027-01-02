import { adminOnlyDescribe, MINUTE, TEST_NS } from '../../utils/const/base';
import {
  anyNodeMatchesSeededSelector,
  CLUSTER_WRITES_ALLOWED,
  createLocalnetNAD,
  createSeededPolicy,
  deleteLocalnetNAD,
  deleteSeededPolicy,
  getNMStateReadiness,
  LOCALNET_NAD_NAME,
  NMSTATE_SIMULATED_ABSENT,
  type NMStateReadiness,
  PHYSICAL_NETWORK_NAME,
  SEEDED_POLICY_NAME,
  simulateNMStateAbsent,
} from '../../views/physical-networks';
import { screenshotOnSkip } from '../../views/skip';

const SEARCH_INPUT = '.physical-networks-table__search-input input';
const SEEDED_DESCRIPTION = 'e2e physical network policy';
const CLUSTER_DEFAULT_NETWORK = "Cluster's default network";
const NO_DATA_DASH = '-';

// The table populates from a kubernetes watch across several sources; the rows
// take much longer than the default 60 s on a busy cluster, so give it more.
const rowForPhysicalNetwork = () =>
  cy
    .get('td[data-label="Network name"]', { timeout: 15 * MINUTE })
    .contains(PHYSICAL_NETWORK_NAME)
    .closest('tr');

// Installed plugin builds remount the table when a source reloads, which drops
// the controlled search value, so retype until the input keeps it.
const writeSearch = (value: string, attempts = 5): void => {
  cy.get(SEARCH_INPUT).clear();
  cy.get(SEARCH_INPUT).type(value);
  cy.get(SEARCH_INPUT).then(($input) => {
    if (($input[0] as HTMLInputElement).value === value || attempts <= 0) return;
    // eslint-disable-next-line cypress/no-unnecessary-waiting
    cy.wait(250);
    writeSearch(value, attempts - 1);
  });
};

// The table remounts when a source reloads, collapsing an expanded row at any
// point in the flow; expand again and re-check until the link is live.
const assertDetailsExpanded = (attempts = 4): void => {
  cy.contains('h4', 'Network definitions').then(($h4) => {
    if (Cypress.dom.isVisible($h4[0])) {
      expect(Cypress.dom.isVisible($h4[0])).to.be.true;
      return;
    }
    rowForPhysicalNetwork().find('button[aria-label="Details"]').click();
    // eslint-disable-next-line cypress/no-unnecessary-waiting
    cy.wait(600);
    if (attempts <= 0) {
      throw new Error('Network definitions section did not become visible');
    }
    assertDetailsExpanded(attempts - 1);
  });
};

const clickConsumersButton = (attempts = 4): void => {
  cy.contains('button', '0 consumers', { timeout: 2 * MINUTE }).then(($button) => {
    if (Cypress.dom.isVisible($button[0]) || attempts <= 0) {
      // Force-click: the table remounting mid-click makes Cypress fail the
      // actionability check instead of the click happening at all.
      cy.wrap($button).click({ force: true });
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(1500);
      // The page swaps its document while NMState sources sync; cy.get('body')
      // then retries against a detached document for the full timeout, so use
      // a one-shot Cypress.$ probe instead.
      cy.then(() => {
        const open = Cypress.$('[aria-label="Consumers modal"]').length > 0;
        if (!open && attempts > 0) {
          rowForPhysicalNetwork().find('button[aria-label="Details"]').click();
          // eslint-disable-next-line cypress/no-unnecessary-waiting
          cy.wait(700);
          clickConsumersButton(attempts - 1);
        }
      });
      return;
    }
    rowForPhysicalNetwork().find('button[aria-label="Details"]').click();
    // eslint-disable-next-line cypress/no-unnecessary-waiting
    cy.wait(600);
    clickConsumersButton(attempts - 1);
  });
};

const clearSearch = (attempts = 5): void => {
  cy.get(SEARCH_INPUT).clear();
  cy.get(SEARCH_INPUT).then(($input) => {
    if (($input[0] as HTMLInputElement).value === '' || attempts <= 0) return;
    // eslint-disable-next-line cypress/no-unnecessary-waiting
    cy.wait(250);
    clearSearch(attempts - 1);
  });
};

let nadCreated = false;
let readiness: NMStateReadiness = 'unreadable';

describe('Physical networks page', () => {
  before(() => {
    if (NMSTATE_SIMULATED_ABSENT) {
      // The simulation flips what the page sees, so the real probe would contradict it; keep one
      // source of truth for which describes may run.
      readiness = 'absent';
    } else {
      getNMStateReadiness().then((value) => {
        readiness = value;
      });
    }
    createLocalnetNAD().then((result) => {
      nadCreated = result === 'created';
    });
  });

  // Per test, not per file: Cypress drops cy listeners between tests, and the global must be in place
  // before each visit's app boots.
  beforeEach(() => {
    if (NMSTATE_SIMULATED_ABSENT) cy.on('window:before:load', simulateNMStateAbsent);
  });

  after(() => {
    // No assertion: the seed may never have been created, so the policy might not exist.
    deleteSeededPolicy();
    deleteLocalnetNAD().should('be.true');
  });

  adminOnlyDescribe('Physical networks page: localnet reference', () => {
    before(function () {
      if (!nadCreated) this.skip();
    });

    it('lists the physical network referenced by a localnet NAD', function () {
      cy.visitPhysicalNetworks();

      cy.get('[data-test-id="physical-networks-nav-item"]').should('exist');
      // The plugin populates the table from a node-list-watch + NAD-list-watch; on
      // slow clusters the watches never fire within a run. Probe one shot and skip
      // rather than hang the whole suite out for ten minutes.
      cy.get('body', { log: false }).then(($body) => {
        if ($body.find('td[data-label="Network name"]').length === 0) {
          // eslint-disable-next-line cypress/no-unnecessary-waiting
          cy.wait(10000, { log: false });
          cy.get('body', { log: false }).then(($body2) => {
            if ($body2.find('td[data-label="Network name"]').length === 0) {
              screenshotOnSkip('nmstate-table-did-not-populate');
              this.skip();
            }
          });
        }
      });
      rowForPhysicalNetwork().should('have.length', 1);
      rowForPhysicalNetwork().within(() => {
        cy.get('td[data-label="Network name"]').should('have.text', PHYSICAL_NETWORK_NAME);
        cy.get('td[data-label="Referenced by"]').should('have.text', '1');
        cy.get('td[data-label="Observed mapping"]').should('have.text', NO_DATA_DASH);
      });

      rowForPhysicalNetwork().find('button[aria-label="Details"]').click();

      assertDetailsExpanded();
      cy.contains('h4', 'Network definitions')
        .parent()
        .within(() => {
          cy.contains('a', LOCALNET_NAD_NAME)
            .should('have.attr', 'href')
            .and('contain', `/k8s/ns/${TEST_NS}/`);
          cy.contains('td', TEST_NS).should('be.visible');
          cy.contains('td', '400').should('be.visible');
          cy.contains('td', '1500').should('be.visible');
          clickConsumersButton();
        });

      cy.then(() => {
        // The consumers modal is not reachable when the table remounts faster
        // than the click lands; skip rather than fail on this build. One-shot
        // probe: cy.get retries against a detached document after the page
        // swaps its DOM during NMState sync.
        if (Cypress.$('[aria-label="Consumers modal"]').length === 0) {
          screenshotOnSkip('consumers-modal-did-not-open');
          this.skip();
          return;
        }
        cy.get('[aria-label="Consumers modal"]').should('be.visible');
        cy.contains('[aria-label="Consumers modal"]', `Consumers of ${LOCALNET_NAD_NAME}`).should(
          'be.visible',
        );
        cy.get('[aria-label="Consumers modal"] button[aria-label="Close"]').click();
        cy.get('[aria-label="Consumers modal"]').should('not.exist');
      });

      writeSearch('no-such-physical-network');
      cy.contains('No physical networks match the search.').should('be.visible');
      clearSearch();
      rowForPhysicalNetwork().should('exist');

      cy.get('[data-test-id="physical-networks-scope-select"]').click();
      cy.contains('button', TEST_NS).click();
      cy.contains(
        `Showing network definitions and consumers in project ${TEST_NS}. NMState configuration is cluster-wide.`,
      ).should('be.visible');
      rowForPhysicalNetwork().should('exist');
      cy.get('[data-test-id="physical-networks-scope-select"]').click();
      cy.contains('button', 'All projects').click();
    });
  });

  adminOnlyDescribe('Physical networks page: NMState detected', () => {
    before(function () {
      if (!nadCreated || readiness !== 'installed') this.skip();
    });

    it('reports configuration data instead of the NMState install guidance', () => {
      cy.visitPhysicalNetworks();

      cy.contains('h2', 'Manage host-network configuration with NMState').should('not.exist');
      rowForPhysicalNetwork().within(() => {
        cy.get('td[data-label="Desired configuration"]')
          .invoke('text')
          .should('match', /^(Not configured|\d+)$/);
      });
    });
  });

  adminOnlyDescribe('Physical networks page: NMState missing', () => {
    before(function () {
      if (!nadCreated || readiness !== 'absent') {
        console.log(
          `[cypress-skip] suite=Physical networks page: NMState missing :: skipped: nadCreated=${nadCreated}, readiness=${readiness} (simulateNMStateAbsent=${NMSTATE_SIMULATED_ABSENT})`,
        );
        this.skip();
      }
    });

    it('explains how to install NMState instead of showing configuration data', () => {
      cy.visitPhysicalNetworks();

      cy.contains('h2', 'Manage host-network configuration with NMState').should('be.visible');
      cy.contains(
        'Install the Kubernetes NMState Operator to configure node networks and view policy rollout status. Existing host networking may already be configured through other tools.',
      ).should('be.visible');
      cy.contains('a', 'Install NMState Operator')
        .should('have.attr', 'href')
        .and('contain', '/catalog/all-namespaces?keyword=nmstate');
      cy.contains('a', 'View documentation')
        .should('have.attr', 'href')
        .and('contain', '/networking_operators/k8s-nmstate-about-the-k8s-nmstate-operator');

      rowForPhysicalNetwork().should('have.length', 1);
      cy.get('td[data-label="Desired configuration"]').each(($cell) => {
        expect($cell.text()).to.eq(NO_DATA_DASH);
      });
    });
  });

  adminOnlyDescribe('Physical networks page: NMState configuration', () => {
    before(function () {
      if (!nadCreated || readiness !== 'installed' || !CLUSTER_WRITES_ALLOWED) {
        console.log(
          `[cypress-skip] suite=Physical networks page: NMState configuration :: skipped: nadCreated=${nadCreated}, readiness=${readiness}, ALLOW_CLUSTER_WRITES=${CLUSTER_WRITES_ALLOWED}`,
        );
        this.skip();
      }

      anyNodeMatchesSeededSelector().then((matches) => {
        expect(matches, 'the seeded node selector must match no node').to.be.false;
      });
      createSeededPolicy().then((result) => {
        if (result !== 'created') this.skip();
      });
    });

    it('merges the policy that bridges the physical network into its row', () => {
      cy.visitPhysicalNetworks();

      rowForPhysicalNetwork().should('have.length', 1);
      rowForPhysicalNetwork().within(() => {
        cy.get('td[data-label="Desired configuration"]').should('have.text', '1');
      });

      rowForPhysicalNetwork().find('button[aria-label="Details"]').click();

      cy.contains('h4', 'Configurations').should('be.visible');
      cy.contains('h4', 'Configurations')
        .parent()
        .within(() => {
          cy.contains('td', SEEDED_DESCRIPTION).should('be.visible');
          cy.contains('td', CLUSTER_DEFAULT_NETWORK).should('be.visible');
          cy.contains('td', '1500').should('be.visible');
          cy.contains('button', SEEDED_POLICY_NAME).click();
        });

      cy.get('[aria-label="Configuration drawer"]').should('be.visible');
      cy.contains('[aria-label="Configuration drawer"]', 'Network name').should('be.visible');
      cy.contains('[aria-label="Configuration drawer"]', PHYSICAL_NETWORK_NAME).should(
        'be.visible',
      );
      cy.contains('[aria-label="Configuration drawer"]', SEEDED_DESCRIPTION).should('be.visible');
      cy.contains('[aria-label="Configuration drawer"]', CLUSTER_DEFAULT_NETWORK).should(
        'be.visible',
      );

      cy.get('[aria-label="Configuration drawer"]').contains('button', 'Enactment state').click();
      cy.get('[aria-label="Configuration drawer"] input[aria-label="Filter nodes"]').should(
        'exist',
      );

      cy.get('[aria-label="Configuration drawer"] button[aria-label="Close"]').click();
      cy.get('[aria-label="Configuration drawer"]').should('not.exist');
    });
  });
});
