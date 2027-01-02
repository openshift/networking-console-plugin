import { K8S_KIND, MINUTE, TEST_NS } from '../utils/const/base';
import { NadData } from '../utils/types/nad';

import { switchToYamlView } from './actions';
import { row } from './selector-common';

export const name = 'input[name="name"]';
export const description = 'input[name="description"]';
export const type =
  '#toggle-nads-network-type, [data-test-id="network-type-toggle"], [aria-label*="Network type"]';
export const cnvBridgeLink = '[data-test-dropdown-menu="cnv-bridge"]';
export const ovnNetwork = 'button[id="ovn-k8s-cni-overlay-link"]';
export const localnet = 'button[id="ovn-k8s-cni-overlay-localnet-link"]';
export const bridgeName = 'input[name="bridge.bridge"]';
export const bridgeVlan = 'input[name="bridge.vlanTagNum"]';
export const bridgeMap =
  '#nads-ovn-physical-network-name, [data-test="nads-ovn-physical-network-name"], input[name*="bridgeMapping"]';
export const bridgeMTU = 'input[name="ovn-k8s-cni-overlay-localnet.mtu"]';
export const localnetVlan = 'input[name="ovn-k8s-cni-overlay-localnet.vlanID"]';
export const confirmBtn = '[data-test="confirm-action"]';
// The generic console details page exposes the resource name as h1[data-test="resource-title"];
// our plugin's page renders the same name in its h1. Assert on the name instead of a
// plugin-specific section heading that does not exist on the generic page.
export const heading = 'h1';
export const createBtn = '#save-changes';
export const macSpoofCHK = 'input[id="bridge.macspoofchk"]';
export const portIsolationCHK = 'input[id="bridge.portIsolation"]';
export const ovnSubnet = 'input[name="ovn-k8s-cni-overlay.subnets"]';
export const localnetSubnet = 'input[name="ovn-k8s-cni-overlay-localnet.subnets"]';
export const exclude = 'input[name="ovn-k8s-cni-overlay-localnet.excludeSubnets"]';

export const createNAD = (nad: NadData, networkType?: string, viaYaml = false) => {
  // A rerun would otherwise fail on AlreadyExists and stay on the form.
  cy.exec(`oc delete net-attach-def ${nad.name} -n ${TEST_NS} --ignore-not-found --wait=false`, {
    failOnNonZeroExit: false,
  });
  cy.visitNAD();
  cy.byButtonText('Create NetworkAttachmentDefinition').click();
  // The editor toggle mounts with the SyncedEditor, which is slow on a loaded cluster.
  cy.get('#form', { timeout: 2 * MINUTE }).check();
  cy.get('#form').should('be.checked');
  // SyncedEditor keeps the name field disabled until the editor finishes
  // mounting, which takes longer on a loaded cluster; cy.type() fails outright
  // on a disabled element instead of retrying.
  cy.get(name, { timeout: MINUTE }).should('be.visible');
  // The form opens with an auto-generated `nad-<adjective>-<noun>` name applied
  // asynchronously by SyncedEditor; wait for it before touching the field.
  cy.get(name).should('not.have.value', '');
  // Clearing the field makes the form regenerate `nad-<adj>-<noun>` for the
  // empty name before the next keystroke lands (CI produced
  // `nad-peach-panthernetwork-bridge`), so replace the value in one pass.
  cy.get(name).type(`{selectall}${nad.name}`, { force: true });
  cy.get(name).should('have.value', nad.name);
  if (nad.description) {
    cy.get(description).clear();
    cy.get(description).type(nad.description);
  }
  cy.get(type).click();
  if (networkType) {
    // PatternFly Dropdown (not Select) renders items as
    // button.pf-v6-c-menu__item[role="menuitem"], never [role="option"].
    // Labels are "OVN Kubernetes L2 overlay network" /
    // "OVN Kubernetes secondary localnet network", so match by substring.
    cy.contains('.pf-v6-c-menu__item', networkType, { timeout: MINUTE })
      .should('be.visible')
      .click();
  }
  switch (nad.type) {
    case 'Bridge': {
      if (!networkType) cy.byButtonText('Linux bridge').click();
      cy.get(bridgeName).clear();
      cy.get(bridgeName).type(nad.bridge);
      if (nad.vlan) {
        cy.get(bridgeVlan).clear();
        cy.get(bridgeVlan).type(nad.vlan);
      }
      if (!nad.macSpoof) {
        cy.get(macSpoofCHK).uncheck();
      }
      if (nad.portIsolation) {
        cy.get(portIsolationCHK).check();
        cy.get(portIsolationCHK).should('be.checked');
      }
      break;
    }
    case 'OVN': {
      if (!networkType) cy.byButtonText('L2 overlay').click();
      if (nad.subnet) {
        cy.get(ovnSubnet).type(nad.subnet);
      }
      break;
    }
    case 'SRIOV': {
      if (!networkType) cy.byButtonText('SR-IOV').click();
      // The resource name dropdown renders inside its own FormGroup and reuses
      // the network-type toggle id, so locate it by its label.
      cy.contains('.pf-v6-c-form__group', 'Resource name', { timeout: MINUTE }).within(() => {
        cy.get('#toggle-nads-network-type, button[aria-expanded]').first().click();
      });
      cy.contains('.pf-v6-c-menu__item', nad.resourceName, { timeout: MINUTE })
        .should('be.visible')
        .click();
      if (nad.vlan) {
        cy.get('input[name="sriov.vlanTagNum"]').clear();
        cy.get('input[name="sriov.vlanTagNum"]').type(nad.vlan);
      }
      break;
    }
    case 'Localnet': {
      if (!networkType) cy.byButtonText('secondary localnet').click();
      cy.get(bridgeMap).clear();
      cy.get(bridgeMap).type(nad.bridge);
      cy.get(bridgeMTU).clear();
      cy.get(bridgeMTU).type(nad.mtu);
      if (nad.vlan) {
        cy.get(localnetVlan).clear();
        cy.get(localnetVlan).type(nad.vlan);
      }
      if (nad.subnet) {
        cy.get(localnetSubnet).type(nad.subnet);
        cy.get(exclude).type(nad.exclude);
      }
      break;
    }
  }
  if (viaYaml) {
    // The YAML view keeps a snapshot of the form from mount time, so wait for
    // the synced document to carry the typed name before submitting.
    switchToYamlView('NetworkAttachmentDefinition', nad.name);
    cy.get(createBtn).click();
    cy.visit(`/k8s/ns/${TEST_NS}/k8s.cni.cncf.io~v1~NetworkAttachmentDefinition?name=${nad.name}`);
    cy.contains(row, nad.name, { timeout: 2 * MINUTE }).should('exist');
    cy.deleteResource(K8S_KIND.NAD, nad.name, TEST_NS);
    return;
  }
  cy.get(createBtn).click();
  // The details page is a deep link to the YAML editor and may render slowly.
  cy.contains(heading, nad.name, { timeout: 4 * MINUTE }).should('exist');
  if (nad.description) {
    cy.contains('[data-test-selector="details-item-label__Description"]', 'Description')
      .parent()
      .should('contain', nad.description);
  }
};
