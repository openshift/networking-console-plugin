import { getPublicEnv, getPublicEnvFlag } from '../../support/env';

// NON_PRIV may arrive as the string "false", which is truthy; compare explicitly.
// Both helpers run a real describe/before so the pending outcome is recorded
// and the skip reason reaches skip-log.txt (via the logSkip task).
export const adminOnlyDescribe = (name: string, suite: () => void): void => {
  if (getPublicEnvFlag('NON_PRIV')) {
    describe(name, () => {
      it(`skipping because NON_PRIV is set for ${name}`, function () {
        cy.task('logSkip', `suite=${name} :: NON_PRIV is set`);
        this.skip();
      });
      suite();
    });
    return;
  }
  describe(name, suite);
};
export const adminOnlyIT = (name: string, fn: () => void): void => {
  if (getPublicEnvFlag('NON_PRIV')) {
    it(`recording pending because NON_PRIV is set for ${name}`, function () {
      cy.task('logSkip', `suite=${name} :: NON_PRIV is set`);
      this.skip();
    });
    return;
  }
  it(name, fn);
};

export const TEST_NS = getPublicEnv('TEST_NS') || 'cy-test-ns';
export const NAD_NS = getPublicEnv('NAD_NS') || 'nad-test-ns';
export const UDN_NS = getPublicEnv('UDN_NS') || 'udn-test-ns';
export const EMPTY_NS = getPublicEnv('EMPTY_NS') || 'empty-test-ns';
export const CUDN_NS = getPublicEnv('CUDN_NS') || 'cudn-test-ns';
export const TOPO_NS = getPublicEnv('TOPO_NS') || 'topo-test-ns';
export const LOCALNET_NS = getPublicEnv('LOCALNET_NS') || 'localnet-test-ns';
export const EXAMPLE = 'example';
export const ALL_PROJ_NS = 'All Projects';
export const TEST_ROUTE_NAME = 'auto-test-route';
export const TEST_POL_NAME = 'auto-test-net-policy';
export const SERVICE_FORM_NAME = 'auto-test-service-form';
export const TEST_MULTI_NAME = 'auto-test-multi-policy';

export const SECOND = 1000;
export const MINUTE = 60000;

export const UDN_LABEL = 'k8s.ovn.org/primary-user-defined-network';
export const CUDN_MEMBER_LABEL = 'e2e.networking-console-plugin/cudn';
export const LOCALNET_MEMBER_LABEL = 'e2e.networking-console-plugin/localnet';

export enum K8S_KIND {
  CUDN = 'ClusterUserDefinedNetwork',
  NAD = 'net-attach-def',
  Project = 'project',
  UDN = 'UserDefinedNetwork',
}

/**
 * Environment-gated describe that records the gate decision in the CI log
 * (and skip-log.txt next to the artifacts), so pending tests never appear
 * without a reason. Tests inside an ungated suite run normally.
 */
export const gatedDescribe = (
  name: string,
  gate: boolean,
  reason: string,
  suite: () => void,
): void => {
  if (gate) {
    describe(name, suite);
    return;
  }
  describe(name, () => {
    it(`skipping because of gate for ${name}`, function () {
      cy.task('logSkip', `suite=${name} :: ${reason}`);
      this.skip();
    });
    suite();
  });
};

/**
 * it.skip alias that records the skip reason in the log file next to the
 * artifacts, so pending tests in the failure report carry it. Use this
 * instead of calling `it.skip(...)` directly.
 */
export const gatedIt = (name: string, reason: string, _fn?: () => void): void => {
  // The skip fires inside `it` body (not before hook) so any surrounding
  // after-hook commands are not caught in the same promise chain as the
  // logSkip task. cy.task returns a promise.
  describe(name, () => {
    it(name, function () {
      cy.task('logSkip', `suite=${name} :: ${reason}`);
      // Mocha short-circuits this.skip() — the callback is never re-entered.
      this.skip();
      // The optional fn parameter exists for callers that want to keep the
      // body around for re-enabling; consumers should pass `undefined` when
      // the test is intentionally always pending.
      void _fn;
    });
  });
};
