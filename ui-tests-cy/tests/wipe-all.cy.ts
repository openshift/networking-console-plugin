// Tear down fixture resources seeded by tests/populate.cy.ts.
// Source of truth for the cleanup order is cleanup.sh; this script delegates.
import './setup/login.cy.ts';

describe('Networking fixtures: wipe_all', () => {
  it('removes all test namespaces and fixture objects', () => {
    cy.exec('bash ../cleanup.sh', {
      failOnNonZeroExit: true,
      timeout: 15 * 60 * 1000,
    }).then((result) => {
      expect(result.exitCode, `cleanup.sh stdout: ${result.stdout}`).to.eq(0);
    });
  });
});
