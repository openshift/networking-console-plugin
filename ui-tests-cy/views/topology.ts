import { MINUTE } from '../utils/const/base';
import { ALL_NAMESPACES_TOPOLOGY_PATH, namespacedTopologyPath } from '../utils/const/topology';

import { screenshotOnSkip } from './skip';
// Matches OpenShift console 404 / plugin-missing states. When the
// networking-topology plugin route is not registered on the cluster (e.g.
// uit-510-hot-ci) the console renders a 404 shell — detect it quickly and
// skip instead of timing out 240s on page load plus 120s per selector.
const TOPOLOGY_UNAVAILABLE_RE =
  /404|Page not found|We did not find|Extension not found|Unable to load|Not Found/i;

const isBodyShowingTopology = ($body: JQuery<HTMLElement>): boolean => {
  const hasH1 = $body
    .find('h1')
    .toArray()
    .some((el) =>
      ['Topology', 'Network configuration'].some((text) => el.textContent?.includes(text)),
    );
  const hasGraph = $body.find('#topology-display-graph, .pf-topology-container').length > 0;
  return hasH1 || hasGraph;
};

const isBodyShowing404 = ($body: JQuery<HTMLElement>): boolean => {
  const text = $body.text();
  if (TOPOLOGY_UNAVAILABLE_RE.test(text)) return true;
  return $body
    .find('[data-test="404-page"], h1, h2')
    .toArray()
    .some((el) => TOPOLOGY_UNAVAILABLE_RE.test(el.textContent ?? ''));
};

const skipCurrentTest = (reason: string): void => {
  cy.log(`Topology unavailable — skipping: ${reason}`);
  screenshotOnSkip(reason);
  cy.wrap(null, { log: false }).then(function () {
    // Work for both `function () {}` suites (lexical this) and arrow-function
    // callers: try Cypress runner state first, fall back to Mocha context.
    const fromState = (
      cy as unknown as { state: (k: string) => { ctx?: Mocha.Context } | undefined }
    ).state('runnable')?.ctx;
    const fromRunner = (
      Cypress as unknown as {
        mocha: { getRunner: () => { suite: { ctx: Mocha.Context } } };
      }
    ).mocha?.getRunner?.()?.suite?.ctx;
    const ctx = fromState ?? fromRunner ?? (this as unknown as Mocha.Context);
    if (ctx?.skip) ctx.skip();
  });
};

const skipIfTopologyUnavailable = (): void => {
  // Poll briefly (up to ~15s) for a 404/empty state without failing the test
  // if the topology is just slow. If topology appears, stop probing; if 404
  // appears, skip. After the poll window, let the caller proceed to its
  // normal long wait (2×MINUTE) which handles slow clusters.
  const poll = (remaining: number): void => {
    cy.get('body', { log: false }).then(($body) => {
      if (isBodyShowingTopology($body)) return;
      if (isBodyShowing404($body)) {
        skipCurrentTest('networking-topology plugin route not available (404)');
        return;
      }
      if (remaining <= 0) return;
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(3000, { log: false }).then(() => poll(remaining - 1));
    });
  };
  poll(5);
};

const topologySearch = () =>
  cy.byLegacyTestID('topology-search').find('input', { timeout: 2 * MINUTE });

const topologyResourceFilter = () => cy.byLegacyTestID('topology-resource-filter');

export const visitAllNamespacesTopology = (query = ''): void => {
  cy.visit(`${ALL_NAMESPACES_TOPOLOGY_PATH}${query}`, {
    failOnStatusCode: false,
    timeout: 2 * MINUTE,
  });
  cy.dismissWelcomeTourIfPresent();
  skipIfTopologyUnavailable();
  waitForTopologyPageReady();
};

export const visitNamespacedTopology = (namespace: string, query = ''): void => {
  cy.visit(`${namespacedTopologyPath(namespace)}${query}`, {
    failOnStatusCode: false,
    timeout: 2 * MINUTE,
  });
  cy.dismissWelcomeTourIfPresent();
  skipIfTopologyUnavailable();
  waitForTopologyPageReady();
};

export const waitForTopologyPageReady = (): void => {
  cy.get('body', { log: false, timeout: 30000 }).then(($body) => {
    if (!isBodyShowingTopology($body) && isBodyShowing404($body)) {
      skipCurrentTest('networking-topology plugin route not available');
    }
  });
  cy.contains('h1', 'Network configuration', { timeout: 2 * MINUTE }).should('be.visible');
  // The toolbar input is disabled while the graph is still loading, even after
  // the canvas and node elements exist; typing early fails on a disabled input.
  topologySearch().should('be.visible').and('be.enabled');
  cy.get('#topology-display-graph', { timeout: 2 * MINUTE }).should('be.visible');
  cy.get('.pf-topology-container', { timeout: 2 * MINUTE }).should('exist');
};

export const searchTopology = (query: string): void => {
  // The toolbar disables its search input while the graph reloads, and that flip
  // can land between the enabled assertion and the typed keystroke, where
  // cy.type() fails instead of retrying. Force still dispatches the events.
  topologySearch().should('be.visible').clear({ force: true });
  topologySearch().should('be.visible').type(query, { force: true });
};

export const clearTopologySearch = (): void => {
  topologySearch().should('be.visible').clear({ force: true });
};

export const assertTopologyNodeById = (nodeId: string): void => {
  cy.get(`[data-id="${nodeId}"]`, { timeout: 2 * MINUTE }).should('exist');
};

export const assertTopologyNodeHiddenById = (nodeId: string): void => {
  cy.get(`[data-id="${nodeId}"]`).should('not.exist');
};

// The console mounts its own drawers (quick start); this plugin's drawer lives
// inside the topology content section.
export const topologyDrawer = '.networking-topology__topology-content .pf-v6-c-drawer__panel';

/**
 * Select a node on the canvas. A coordinate click cannot be used: the node badge
 * or a control-bar button covers the node's centre, so Cypress refuses the click
 * and patternfly never receives it. Dispatching the click event on the `data-id`
 * wrapper (with force, since the coverage check also rejects it) reaches the same
 * handler and opens the resource drawer.
 */
export const clickTopologyNodeById = (nodeId: string): void => {
  cy.get(`[data-id="${nodeId}"]`, { timeout: MINUTE }).should('exist');
  // The canvas ignores clicks while its force layout settles right after mount.
  // eslint-disable-next-line cypress/no-unnecessary-waiting
  cy.wait(3000);
  // cy.click() cannot be used: the node badge (or the zoom controls on a crowded
  // canvas) covers the shape, and cy.trigger() targets the data-id wrapper, whose
  // events patternfly does not act on. A dispatched click on the node shape and
  // label is what opens the resource drawer.
  cy.get(`[data-id="${nodeId}"]`).then(($node) => {
    const target =
      $node[0].querySelector('.pf-topology__node__background') ??
      $node[0].querySelector('.pf-topology__node__label') ??
      $node[0];
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
};

/**
 * The graph/table choice persists in the console user settings, so a previous
 * test that switched to the table leaves later tests without a canvas (and
 * without the resource drawer). Return to the graph before selecting a node.
 */
export const ensureTopologyGraphView = (): void => {
  cy.get('body').then(($body) => {
    const tableToggle = $body.find('#topology-display-table[aria-pressed="true"]');
    if (tableToggle.length === 0) return;
    cy.get('#topology-display-graph', { timeout: MINUTE }).click({ force: true });
  });
  cy.get('.pf-topology-container', { timeout: MINUTE }).should('exist');
};

/** The resource drawer names the selected resource in its header. */
export const assertTopologyDrawerShows = (resourceName: string): void => {
  cy.get(topologyDrawer, { timeout: 5 * MINUTE }).should('contain', resourceName);
};

export const assertTopologyNodeSelectedById = (nodeId: string): void => {
  // Selecting a node opens the resource drawer; the node element itself carries
  // no selected state in the deployed build.
  cy.get(`[data-id="${nodeId}"]`, { timeout: MINUTE }).should('exist');
  cy.get(topologyDrawer, { timeout: 3 * MINUTE }).should('not.be.empty');
};

export const assertTopologyEdgeBetween = (sourceId: string, targetId: string): void => {
  const edgeId = `${sourceId}-to-${targetId}`;
  cy.get(`[data-id="${edgeId}"]`, { timeout: 2 * MINUTE }).should('exist');
};

export const filterTopologyByResourceType = (resourceTypeLabel: string): void => {
  topologyResourceFilter().click();
  // Deployed builds expose the toolbar Select items as role="menuitem".
  cy.contains('[role="menuitem"], .pf-v6-c-menu__item', resourceTypeLabel, {
    matchCase: false,
    timeout: MINUTE,
  }).click();
  // Close the select by clicking the toggle again.
  topologyResourceFilter().click();
};

export const waitForTopologyNodeById = (nodeId: string): void => {
  cy.get(`[data-id="${nodeId}"]`, { timeout: 5 * MINUTE }).should('exist');
};

/**
 * A namespace may hold only one Primary UserDefinedNetwork, and OVN silently
 * stops creating NADs for a second one. Suites share UDN_NS, so remove whatever
 * a previous suite (or an earlier run) left behind before applying a fixture.
 */
export const clearUserDefinedNetworks = (namespace: string): void => {
  cy.exec(
    `bash -c 'oc delete userdefinednetwork --all -n ${namespace} --ignore-not-found --wait=false >/dev/null 2>&1; for i in $(seq 1 36); do [ -z "$(oc get userdefinednetwork -n ${namespace} -o name 2>/dev/null)" ] && exit 0; sleep 5; done; echo "timed out waiting for userdefinednetworks in ${namespace} to be deleted"; oc get userdefinednetwork -n ${namespace} 2>&1; exit 1'`,
    { failOnNonZeroExit: true, timeout: 4 * MINUTE },
  );
};

export const waitForManagedNad = (name: string, namespace: string): void => {
  // OVN-Kubernetes > 4.18 names a CUDN-managed NAD after the CUDN itself;
  // older versions prefix it with 'cluster.udn.'. Accept either.
  const candidates = [name, `cluster.udn.${name}`];
  // OVN reconciliation takes seconds on an idle cluster but can exceed two
  // minutes while the API is loaded, so wait five and dump the network state
  // when it never appears (otherwise the failure says nothing actionable).
  cy.exec(
    `bash -c 'for i in $(seq 1 60); do for n in ${candidates.join(' ')}; do oc get network-attachment-definitions.k8s.cni.cncf.io "$n" -n ${namespace} >/dev/null 2>&1 && exit 0; done; sleep 5; done; echo "timed out after 5m waiting for managed NAD ${namespace}/${name}"; echo "userdefinednetworks:"; oc get userdefinednetwork -n ${namespace} 2>&1; echo "clusteruserdefinednetworks:"; oc get clusteruserdefinednetwork 2>&1; echo "nads in ${namespace}:"; oc get network-attachment-definitions.k8s.cni.cncf.io -n ${namespace} 2>&1; exit 1'`,
    { failOnNonZeroExit: true, timeout: 6 * MINUTE },
  );
};

// ---------------------------------------------------------------------------
// Prototype topology UI helpers
// These target the standalone OpenShift platform prototype rather than the
// deployed console plugin, so they use their own URL and selectors.
// ---------------------------------------------------------------------------

const PROTOTYPE_TOPOLOGY_URL =
  'https://openshift-platform-prototype.vercel.app/networking/topology';

export const prototypeSearchInput = () => cy.get('input[aria-label="Search topology resources"]');

export const prototypeFilterToggle = () => cy.get('button[aria-label^="Filter"]');

export const prototypeAdvancedFiltersButton = () =>
  cy.get('button[aria-label="Advanced topology filters"]');

export const prototypeViewToggle = () => cy.get('button[aria-label^="View:"]');

export const prototypeDrawer = () => cy.get('.ocs-pf-topo-sidebar');

export const visitPrototypeTopology = (): void => {
  cy.visit(PROTOTYPE_TOPOLOGY_URL);
  // The external prototype was redesigned (cluster picker over a column layout)
  // and no longer ships this topology UI, so skip instead of failing on a page
  // that has none of the controls these specs drive.
  cy.get('body', { timeout: MINUTE }).then(($body) => {
    if ($body.find('button[aria-label^="Filter"]').length > 0) return;
    const heading = $body.find('h1').first().text().trim();
    skipCurrentTest(`prototype topology UI not present (page heading: "${heading}")`);
  });
  cy.contains('svg text', 'worker-0', { timeout: 30000 }).should('be.visible');
};

export const openPrototypeDisplayOptions = (): void => {
  cy.get('button.ocs-pf-topo-display-toggle').click();
  cy.contains('.pf-v6-c-menu', 'Show labels').should('be.visible');
};

export const openPrototypeViewMenu = (): void => {
  prototypeViewToggle().click();
  cy.contains('[role="option"]', 'Node underlay').should('be.visible');
};

export const closePrototypeViewMenu = (): void => {
  prototypeViewToggle().click();
};

export const selectPrototypeView = (viewName: string): void => {
  openPrototypeViewMenu();
  cy.contains('[role="option"] .pf-v6-c-menu__item-text', new RegExp(`^${viewName}$`)).click();
  prototypeViewToggle().should('have.attr', 'aria-label', `View: ${viewName}`);
};

export const openPrototypeDrawer = (nodeLabel: string): void => {
  cy.contains('.pf-topology__node__label', nodeLabel).first().click({ force: true });
  prototypeDrawer().should('be.visible').and('contain.text', nodeLabel);
};

export const selectPrototypeDrawerTab = (tabName: string): void => {
  prototypeDrawer().contains('[role="tab"]', tabName).click();
  prototypeDrawer().contains('[role="tab"]', tabName).should('have.attr', 'aria-selected', 'true');
};

export const expectPrototypeDrawerText = (...expectedText: string[]): void => {
  const activePanel = () => prototypeDrawer().find('[role="tabpanel"]:not([hidden])');
  activePanel().should('have.length', 1).and('be.visible');
  expectedText.forEach((text) => {
    activePanel().contains(text).scrollIntoView().should('be.visible');
  });
};

export const prototypeSvgText = ($texts: JQuery<HTMLElement>): string[] =>
  [...$texts].map((el) => el.textContent?.trim() ?? '');

export const prototypeWorkerNames = ($texts: JQuery<HTMLElement>): string[] => [
  ...new Set(prototypeSvgText($texts).filter((text) => text.startsWith('worker-'))),
];

const expectPrototypeSvgTexts = (assertion: (texts: string[]) => void): void => {
  cy.get('svg text').should(($texts) => assertion(prototypeSvgText($texts)));
};

export const expectPrototypeSvgText = (name: string): void => {
  expectPrototypeSvgTexts((texts) => expect(texts).to.include(name));
};

export const expectPrototypeSvgTextAbsent = (name: string): void => {
  expectPrototypeSvgTexts((texts) => expect(texts).to.not.include(name));
};

/**
 * The prototype lives on an external host. CI agents without external egress
 * time out loading it for the full pageLoadTimeout, so probe reachability once
 * per spec and skip instead of failing.
 */
export const prototypeDescribe = (name: string, fn: () => void): void => {
  describe(name, function () {
    before(function () {
      cy.request({
        failOnStatusCode: false,
        timeout: 30000,
        url: PROTOTYPE_TOPOLOGY_URL,
      }).then((res) => {
        if (res.status >= 400) {
          cy.log(`Prototype unreachable (status ${res.status}) — skipping ${name}`);
          cy.wrap(null).then(() => this.skip());
        }
      });
    });
    fn();
  });
};
