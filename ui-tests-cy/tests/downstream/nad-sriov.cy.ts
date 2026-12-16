import { getPublicEnv } from '../../support/env';
import { gatedDescribe, K8S_KIND, TEST_NS } from '../../utils/const/base';
import { NAD_SRIOV, NAD_SRIOV_YAML } from '../../utils/const/nad';
import { createNAD } from '../../views/nad';

// The SR-IOV CNI resource name comes from the SriovNetworkNodePolicy the
// cluster reports (`sriov_nics` on clusters where SR-IOV is set up); clusters
// without a SriovNetworkNodePolicy hide the type from the form, so skip.
const sriovAvailable = getPublicEnv('SRIOV_AVAILABLE') === 'true';

gatedDescribe(
  'NADs page - SR-IOV',
  sriovAvailable,
  `describeSriov is skipping since SRIOV_AVAILABLE is ${sriovAvailable}`,
  () => {
    it('create NAD with SR-IOV', () => {
      createNAD(NAD_SRIOV, 'SR-IOV');
      cy.deleteResource(K8S_KIND.NAD, NAD_SRIOV.name, TEST_NS);
    });

    it('create NAD with SR-IOV (YAML view)', () => {
      createNAD(NAD_SRIOV_YAML, 'SR-IOV', true);
      cy.deleteResource(K8S_KIND.NAD, NAD_SRIOV_YAML.name, TEST_NS);
    });
  },
);
