// Populate fixture resources for manual/ad-hoc runs.
// Source of truth for the resource list is setup.sh; this script delegates.
import './setup/login.cy.ts';

describe('Networking fixtures: populate', () => {
  it('creates all test namespaces and seeds the fixture objects', () => {
    cy.exec('bash ../setup.sh', {
      failOnNonZeroExit: true,
      timeout: 15 * 60 * 1000,
    }).then((result) => {
      expect(result.exitCode, `setup.sh stdout: ${result.stdout}`).to.eq(0);
    });
  });
});
