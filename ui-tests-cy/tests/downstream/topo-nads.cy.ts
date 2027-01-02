import { checkErrors } from '../../support';
import { gatedIt, MINUTE, NAD_NS, UDN_NS } from '../../utils/const/base';
import {
  CUDN_NAD_NAME,
  CUDN_NAD_NODE_ID,
  CUDN_NAME,
  CUDN_NODE_ID,
  CUDN_NS,
  NAD_CNV_BRIDGE,
  NAD_CNV_BRIDGE_NODE_ID,
  NAD_OVN,
  NAD_OVN_NODE_ID,
  NAD_SRIOV,
  NAD_SRIOV_NODE_ID,
  TOPOLOGY_EMPTY_NS,
  UDN_NAD_NODE_ID,
  UDN_NAME,
  UDN_NODE_ID,
} from '../../utils/const/topology';
import {
  assertTopologyEdgeBetween,
  assertTopologyNodeById,
  assertTopologyNodeHiddenById,
  assertTopologyNodeSelectedById,
  clearTopologySearch,
  clearUserDefinedNetworks,
  clickTopologyNodeById,
  filterTopologyByResourceType,
  searchTopology,
  visitAllNamespacesTopology,
  visitNamespacedTopology,
  waitForManagedNad,
  waitForTopologyNodeById,
  waitForTopologyPageReady,
} from '../../views/topology';

const FIXTURE = 'fixtures/network-topology-nads.yaml';

describe('Network configuration - NAD nodes', () => {
  before(() => {
    cy.login();
    // Another suite may have left a Primary UDN in this namespace, which would
    // block OVN from creating the NADs this fixture expects.
    clearUserDefinedNetworks(UDN_NS);
    cy.applyFixtureFile(FIXTURE);
    waitForManagedNad(UDN_NAME, UDN_NS);
    waitForManagedNad(CUDN_NAD_NAME, CUDN_NS);
  });

  afterEach(() => {
    checkErrors();
  });

  after(() => {
    cy.exec(`oc delete clusteruserdefinednetwork ${CUDN_NAME} --ignore-not-found --wait=false`, {
      failOnNonZeroExit: false,
      timeout: MINUTE,
    });
    cy.exec(
      `oc delete userdefinednetwork ${UDN_NAME} -n ${UDN_NS} --ignore-not-found --wait=false`,
      {
        failOnNonZeroExit: false,
        timeout: MINUTE,
      },
    );
    cy.exec(
      `oc delete net-attach-def ${NAD_CNV_BRIDGE} ${NAD_OVN} ${NAD_SRIOV} -n ${NAD_NS} --ignore-not-found --wait=false`,
      { failOnNonZeroExit: false, timeout: MINUTE },
    );
  });

  it('loads topology normally when no NADs exist in the active namespace', () => {
    visitNamespacedTopology(TOPOLOGY_EMPTY_NS);
    waitForTopologyPageReady();
    assertTopologyNodeHiddenById(NAD_CNV_BRIDGE_NODE_ID);
    assertTopologyNodeHiddenById(NAD_OVN_NODE_ID);
    assertTopologyNodeHiddenById(NAD_SRIOV_NODE_ID);
  });

  it('shows NAD nodes for cnv-bridge, OVN-K, and SR-IOV types', () => {
    visitAllNamespacesTopology();
    waitForTopologyNodeById(NAD_CNV_BRIDGE_NODE_ID);
    assertTopologyNodeById(NAD_CNV_BRIDGE_NODE_ID);
    assertTopologyNodeById(NAD_OVN_NODE_ID);
    assertTopologyNodeById(NAD_SRIOV_NODE_ID);
  });

  // The deployed 5.1-rc.2 plugin crashes on ?resourceTypes= navigation (TypeError).
  gatedIt(
    'filters the graph to NetworkAttachmentDefinition nodes',
    'deployed 5.1-rc.2 plugin crashes with "Cannot read properties of undefined (reading \'children\')" on ?resourceTypes= navigation',
    () => {
      visitAllNamespacesTopology();
      waitForTopologyNodeById(UDN_NODE_ID);
      waitForTopologyNodeById(CUDN_NODE_ID);
      waitForTopologyNodeById(NAD_CNV_BRIDGE_NODE_ID);

      filterTopologyByResourceType('NetworkAttachmentDefinition');
      assertTopologyNodeById(NAD_CNV_BRIDGE_NODE_ID);
      assertTopologyNodeById(NAD_OVN_NODE_ID);
      assertTopologyNodeById(NAD_SRIOV_NODE_ID);
      assertTopologyNodeById(UDN_NAD_NODE_ID);
      assertTopologyNodeHiddenById(UDN_NODE_ID);
      assertTopologyNodeHiddenById(CUDN_NODE_ID);
    },
  );

  it('shows edges between a UDN and its matching NAD', () => {
    visitAllNamespacesTopology();
    waitForTopologyNodeById(UDN_NODE_ID);
    waitForTopologyNodeById(UDN_NAD_NODE_ID);
    searchTopology(UDN_NAME);
    assertTopologyNodeById(UDN_NODE_ID);
    assertTopologyNodeById(UDN_NAD_NODE_ID);
    assertTopologyEdgeBetween(UDN_NODE_ID, UDN_NAD_NODE_ID);
    clearTopologySearch();
  });

  it('shows edges between a CUDN and its bridge NAD', () => {
    visitAllNamespacesTopology();
    waitForTopologyNodeById(CUDN_NODE_ID);
    waitForTopologyNodeById(CUDN_NAD_NODE_ID);
    searchTopology(CUDN_NAME);
    assertTopologyNodeById(CUDN_NODE_ID);
    assertTopologyNodeById(CUDN_NAD_NODE_ID);
    assertTopologyEdgeBetween(CUDN_NODE_ID, CUDN_NAD_NODE_ID);
    clearTopologySearch();
  });

  it('selects a NAD node when clicked on the canvas', () => {
    visitAllNamespacesTopology();
    waitForTopologyNodeById(NAD_CNV_BRIDGE_NODE_ID);
    searchTopology(NAD_CNV_BRIDGE);
    clickTopologyNodeById(NAD_CNV_BRIDGE_NODE_ID);
    assertTopologyNodeSelectedById(NAD_CNV_BRIDGE_NODE_ID);
    clearTopologySearch();
  });

  // The deployed 5.1-rc.2 plugin crashes on ?resourceTypes= navigation (TypeError).
  gatedIt(
    'can filter to a single NAD type via the resource filter',
    'deployed 5.1-rc.2 plugin crashes with "Cannot read properties of undefined (reading \'children\')" on ?resourceTypes= navigation',
    () => {
      // The previous canvas-click test opens the node drawer, which removes the
      // toolbar; revisit to reset the page state.
      visitAllNamespacesTopology();
      waitForTopologyNodeById(NAD_CNV_BRIDGE_NODE_ID);
      waitForTopologyNodeById(UDN_NODE_ID);
      waitForTopologyNodeById(CUDN_NODE_ID);
      filterTopologyByResourceType('NetworkAttachmentDefinition');
      waitForTopologyNodeById(NAD_OVN_NODE_ID);
      assertTopologyNodeById(NAD_OVN_NODE_ID);
      assertTopologyNodeById(NAD_SRIOV_NODE_ID);
      assertTopologyNodeHiddenById(UDN_NODE_ID);
    },
  );
});
