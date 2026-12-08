import { adminOnlyDescribe, K8S_KIND, TEST_NS } from '../../utils/const/base';
import { NAD_BRIDGE, NAD_BRIDGE_PORT_ISOLATION } from '../../utils/const/nad';
import { createNAD } from '../../views/nad';

adminOnlyDescribe('Test linux bridge NAD', () => {
  it('create NAD with MAC Spoof checked', () => {
    createNAD(NAD_BRIDGE);
  });

  // Polarion: CNV-16885 — OCPNETUI-200
  it('create NAD with Port isolation checked', () => {
    createNAD(NAD_BRIDGE_PORT_ISOLATION);

    cy.contains(
      '.co-m-horizontal-nav__menu-item a, [data-test-id="horizontal-link-YAML"]',
      'YAML',
    ).click();
    cy.get('.monaco-editor', { timeout: 30000 }).should('exist');

    const ns = TEST_NS;
    const nadName = NAD_BRIDGE_PORT_ISOLATION.name;
    cy.task('execOc', {
      args: ['get', 'net-attach-def', nadName, '-n', ns, '-o', 'jsonpath={.spec.config}'],
    }).then((stdout: string) => {
      expect(stdout, 'oc get net-attach-def config').to.be.a('string').and.not.be.empty;
      const config = JSON.parse(stdout);
      expect(config.portIsolation, 'portIsolation').to.eq(true);
      expect(config.macspoofchk, 'macspoofchk').to.eq(true);
      expect(config.type, 'type').to.eq('bridge');
    });

    cy.deleteResource(K8S_KIND.NAD, nadName, ns);
  });
});
