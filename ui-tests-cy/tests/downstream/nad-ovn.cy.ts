import { adminOnlyDescribe, K8S_KIND, TEST_NS } from '../../utils/const/base';
import { NAD_OVN, NAD_OVN_YAML } from '../../utils/const/nad';
import { createNAD } from '../../views/nad';

adminOnlyDescribe('NADs page - OVN L2 overlay', () => {
  it('create NAD with L2 overlay network', function () {
    createNAD(NAD_OVN, 'L2 overlay');
  });

  it('create NAD with L2 overlay network (YAML view)', function () {
    createNAD(NAD_OVN_YAML, 'L2 overlay', true);
    cy.deleteResource(K8S_KIND.NAD, NAD_OVN_YAML.name, TEST_NS);
  });
});
