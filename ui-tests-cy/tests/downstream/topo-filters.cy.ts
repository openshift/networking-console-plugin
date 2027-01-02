import { checkErrors } from '../../support';
import { gatedIt, MINUTE, TOPO_NS } from '../../utils/const/base';
import { NAD_CNV_BRIDGE_NODE_ID } from '../../utils/const/topology';
import {
  assertTopologyNodeById,
  assertTopologyNodeHiddenById,
  clearUserDefinedNetworks,
  filterTopologyByResourceType,
  visitAllNamespacesTopology,
  waitForManagedNad,
  waitForTopologyNodeById,
} from '../../views/topology';

const FIXTURE = 'fixtures/topo-all-networks.yaml';
const NAD_BRIDGE = 'topo-bridge';
const NAD_OVN = 'topo-ovn';
const UDN = 'topo-udn';
const CUDN = 'topo-cudn';

const NAD_BRIDGE_NODE_ID = `NetworkAttachmentDefinition-${TOPO_NS}-${NAD_BRIDGE}`;
const NAD_OVN_NODE_ID = `NetworkAttachmentDefinition-${TOPO_NS}-${NAD_OVN}`;
const UDN_NODE_ID = `UserDefinedNetwork-${TOPO_NS}-${UDN}`;
const CUDN_NODE_ID = `ClusterUserDefinedNetwork-cluster-${CUDN}`;
const CUDN_NAD_NODE_ID = `NetworkAttachmentDefinition-${TOPO_NS}-${CUDN}`;

// The display toggle drops clicks while the graph is still settling, and CI proves
// the toggle can stay unpressed after one click, so retry until it takes effect.
const switchTopologyView = (view: 'graph' | 'table', attempts = 5): void => {
  cy.get(`#topology-display-${view}`, { timeout: MINUTE }).then(($button) => {
    if ($button.attr('aria-pressed') === 'true' || attempts <= 0) return;
    cy.wrap($button).click({ force: true });
    // eslint-disable-next-line cypress/no-unnecessary-waiting
    cy.wait(500);
    switchTopologyView(view, attempts - 1);
  });
};

describe('Network configuration - resource-type filters', () => {
  before(() => {
    cy.login();
    // One primary UDN per namespace; a previous run may have left one behind.
    clearUserDefinedNetworks(TOPO_NS);
    cy.applyFixtureFile(FIXTURE);
    waitForManagedNad(UDN, TOPO_NS);
    waitForManagedNad(CUDN, TOPO_NS);
  });

  afterEach(() => {
    checkErrors();
  });

  after(() => {
    cy.exec(`oc delete clusteruserdefinednetwork ${CUDN} --ignore-not-found --wait=false`, {
      failOnNonZeroExit: false,
      timeout: MINUTE,
    });
    cy.exec(`oc delete userdefinednetwork ${UDN} -n ${TOPO_NS} --ignore-not-found --wait=false`, {
      failOnNonZeroExit: false,
      timeout: MINUTE,
    });
    cy.exec(
      `oc delete net-attach-def ${NAD_BRIDGE} ${NAD_OVN} -n ${TOPO_NS} --ignore-not-found --wait=false`,
      {
        failOnNonZeroExit: false,
        timeout: MINUTE,
      },
    );
  });

  it('renders every network resource type in the namespace', () => {
    visitAllNamespacesTopology();
    waitForTopologyNodeById(NAD_BRIDGE_NODE_ID);
    assertTopologyNodeById(NAD_BRIDGE_NODE_ID);
    assertTopologyNodeById(NAD_OVN_NODE_ID);
    assertTopologyNodeById(UDN_NODE_ID);
    assertTopologyNodeById(CUDN_NODE_ID);
    assertTopologyNodeById(CUDN_NAD_NODE_ID);
    // Guard against the fixture coincidence of an equally named NAD in another
    // namespace being matched instead of this namespace's node.
    assertTopologyNodeHiddenById(NAD_CNV_BRIDGE_NODE_ID);
  });

  // The deployed 5.1-rc.2 plugin crashes with "Cannot read properties of undefined (reading 'children')"
  // when interacting with the resource-type filter (popover-toolbar button or ?resourceTypes= query).
  gatedIt(
    'filters the graph to NetworkAttachmentDefinition nodes',
    'deployed 5.1-rc.2 plugin crashes with "Cannot read properties of undefined (reading \'children\')" on ?resourceTypes= navigation',
    () => {
      visitAllNamespacesTopology();
      waitForTopologyNodeById(NAD_BRIDGE_NODE_ID);
      waitForTopologyNodeById(NAD_OVN_NODE_ID);
      waitForTopologyNodeById(UDN_NODE_ID);
      waitForTopologyNodeById(CUDN_NODE_ID);
      waitForTopologyNodeById(CUDN_NAD_NODE_ID);
      filterTopologyByResourceType('NetworkAttachmentDefinition');
      waitForTopologyNodeById(NAD_BRIDGE_NODE_ID);
      assertTopologyNodeById(NAD_OVN_NODE_ID);
      assertTopologyNodeHiddenById(UDN_NODE_ID);
      assertTopologyNodeHiddenById(CUDN_NODE_ID);
    },
  );

  gatedIt(
    'filters the graph to UserDefinedNetwork nodes',
    'deployed 5.1-rc.2 plugin crashes with "Cannot read properties of undefined (reading \'children\')" on ?resourceTypes= navigation',
    () => {
      visitAllNamespacesTopology();
      waitForTopologyNodeById(NAD_BRIDGE_NODE_ID);
      waitForTopologyNodeById(NAD_OVN_NODE_ID);
      waitForTopologyNodeById(UDN_NODE_ID);
      waitForTopologyNodeById(CUDN_NODE_ID);
      waitForTopologyNodeById(CUDN_NAD_NODE_ID);
      filterTopologyByResourceType('UserDefinedNetwork');
      waitForTopologyNodeById(UDN_NODE_ID);
      assertTopologyNodeHiddenById(NAD_BRIDGE_NODE_ID);
      assertTopologyNodeHiddenById(CUDN_NODE_ID);
    },
  );

  gatedIt(
    'filters the graph to ClusterUserDefinedNetwork nodes',
    'deployed 5.1-rc.2 plugin crashes with "Cannot read properties of undefined (reading \'children\')" on ?resourceTypes= navigation',
    () => {
      visitAllNamespacesTopology();
      waitForTopologyNodeById(NAD_BRIDGE_NODE_ID);
      waitForTopologyNodeById(NAD_OVN_NODE_ID);
      waitForTopologyNodeById(UDN_NODE_ID);
      waitForTopologyNodeById(CUDN_NODE_ID);
      waitForTopologyNodeById(CUDN_NAD_NODE_ID);
      filterTopologyByResourceType('ClusterUserDefinedNetwork');
      waitForTopologyNodeById(CUDN_NODE_ID);
      assertTopologyNodeHiddenById(UDN_NODE_ID);
      assertTopologyNodeHiddenById(NAD_OVN_NODE_ID);
    },
  );

  it('switches between the topology graph and the table list', () => {
    visitAllNamespacesTopology();
    waitForTopologyNodeById(NAD_BRIDGE_NODE_ID);
    switchTopologyView('graph');
    cy.get('.pf-topology-container').should('exist');

    switchTopologyView('table');
    cy.get('.pf-topology-container').should('not.exist');
    // The plugin's table view renders the console resource list, not the seeded CRDs.

    switchTopologyView('graph');
    cy.get('.pf-topology-container').should('exist');
  });
});
