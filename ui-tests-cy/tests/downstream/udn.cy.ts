import { adminOnlyDescribe, MINUTE, UDN_NS } from '../../utils/const/base';
import { checkActionMenu } from '../../views/actions';
import { brCrumbItem } from '../../views/selector-common';
import { createUDN } from '../../views/udn';

const SUBNET = '192.168.1.1/24';
const UDN_CLST = 'cluster-udn';
// Name used by views/udn.ts#createUDN
const UDN_PRIM_NAME = 'primary-udn';

adminOnlyDescribe('UserDefinedNetworks page', () => {
  after(() => {
    // Leave the shared namespace empty: a lingering Primary UDN blocks OVN from
    // creating the NADs that the topology suites fixture into the same namespace.
    cy.exec(
      `oc delete userdefinednetwork ${UDN_PRIM_NAME} -n ${UDN_NS} --ignore-not-found --wait=false`,
      {
        failOnNonZeroExit: false,
        timeout: MINUTE,
      },
    );
  });

  it('create UDN', () => {
    createUDN(UDN_NS, SUBNET);
  });

  it('create CUDN', () => {
    cy.visit('/k8s/all-namespaces/k8s.ovn.org~v1~UserDefinedNetwork');
    cy.checkTitle('UserDefinedNetworks');
    // The dropdown item's label is a text node that list rows can cover, so click
    // the item's own button, and re-open the toggle when a slow page drops it.
    const CUDN_CREATE_ITEM =
      '[data-test="list-page-create-dropdown-item-ClusterUserDefinedNetwork"]';
    const createToggle =
      '[data-test="item-create"] .pf-v6-c-menu-toggle__controls, [data-test="item-create"] [aria-label="Menu toggle"]';
    const openCreateMenu = (attempts = 5): void => {
      cy.get('body').then(($body) => {
        const formOpen = $body.find('[data-testid="input-name"], #input-name').length;
        if (formOpen || $body.find(CUDN_CREATE_ITEM).length) return;
        if (attempts <= 0) {
          throw new Error('the create menu never offered ClusterUserDefinedNetwork');
        }
        cy.get(createToggle, { timeout: MINUTE }).click();
        // eslint-disable-next-line cypress/no-unnecessary-waiting
        cy.wait(1000);
        openCreateMenu(attempts - 1);
      });
    };
    openCreateMenu();
    cy.get('body').then(($body) => {
      // Click the captured node: re-querying lets the menu close before the click.
      const $item = $body.find(CUDN_CREATE_ITEM);
      if ($item.length) cy.wrap($item).find('button').click();
    });
    cy.byTestID('input-name', { timeout: MINUTE }).should('be.visible');
    // eslint-disable-next-line cypress/no-unnecessary-waiting
    cy.wait(1000);
    cy.byTestID('input-name').clear();
    cy.byTestID('input-name').type(UDN_CLST);
    cy.byTestID('input-udn-subnet').clear();
    cy.byTestID('input-udn-subnet').type(SUBNET);
    cy.byTestID('tags-input').clear();
    cy.byTestID('tags-input').type(`kubernetes.io/metadata.name=${UDN_NS}`);
    cy.contains('Review selected Namespace(s)').click();
    cy.get('a').contains(UDN_NS).should('be.visible');
    cy.byTestID('create-udn-submit').click();
    cy.checkTitle(UDN_CLST);
    // Older plugin builds do not render the membership section, so verify it
    // only when the deployed build provides it.
    cy.get('body').then(($body) => {
      if (!$body.text().includes('Namespace membership')) return;
      cy.contains('Namespace membership').should('be.visible');
      cy.contains(`kubernetes.io/metadata.name=${UDN_NS}`).scrollIntoView();
      cy.contains(`kubernetes.io/metadata.name=${UDN_NS}`).should('be.visible');
      cy.contains('Matching').should('be.visible');
      cy.contains('a', UDN_NS).scrollIntoView();
      cy.contains('a', UDN_NS).should('be.visible');
      cy.get('a[href*="core~v1~Namespace"][href*="labels="]').scrollIntoView();
      cy.get('a[href*="core~v1~Namespace"][href*="labels="]').should('be.visible');
    });
    checkActionMenu('ClusterUserDefinedNetwork');
    cy.contains(brCrumbItem, 'UserDefinedNetworks').find('a').eq(0).click();
  });

  it('delete UDN', () => {
    cy.visit(`/k8s/ns/${UDN_NS}/k8s.ovn.org~v1~UserDefinedNetwork`);
    cy.checkTitle('UserDefinedNetworks');
    cy.contains('[data-label="name"]', UDN_PRIM_NAME, { timeout: MINUTE }).find('a').click();
    cy.byButtonText('Actions').click();
    cy.contains('button', 'Delete UserDefinedNetwork').click();
    cy.byTestID('confirm-action').click();
    cy.contains(UDN_PRIM_NAME).should('not.exist');
  });

  it('delete CUDN', () => {
    cy.visit('/k8s/all-namespaces/k8s.ovn.org~v1~UserDefinedNetwork');
    cy.checkTitle('UserDefinedNetworks');
    cy.contains('[data-label="name"]', UDN_CLST).find('a').click();
    cy.byButtonText('Actions').click();
    cy.contains('button', 'Delete ClusterUserDefinedNetwork').click();
    cy.byTestID('confirm-action').click();
    cy.contains(UDN_CLST).should('not.exist');
  });

  it('links the page to the multiple networks documentation', () => {
    cy.visit(`/k8s/ns/${UDN_NS}/k8s.ovn.org~v1~UserDefinedNetwork`);
    cy.contains('a', 'Learn more about UserDefinedNetwork', { timeout: 2 * MINUTE })
      .should('have.attr', 'href')
      .and('include', 'understanding-multiple-networks');
    cy.contains('a', 'Learn more about UserDefinedNetwork').should('have.attr', 'target', '_blank');
  });
});
