import { getPublicEnv } from '../../support/env';
import { gatedDescribe } from '../../utils/const/base';
import { NAD_LOCALNET, NAD_LOCALNET_YAML } from '../../utils/const/nad';
import { createNAD } from '../../views/nad';
import { deleteRowFromList } from '../../views/selector-common';

// The form validates the physical network name against the localnet names
// NMState reports on NodeNetworkStates (probed in plugins/index.ts), so type one
// of the reported names instead of a hardcoded one; without any, a secondary
// localnet NAD cannot be created and the suite is skipped.
const localnetNames = (getPublicEnv('OVN_LOCALNET_NAMES') || '').split(',').filter(Boolean);
const physicalNetworkName = localnetNames[0];

gatedDescribe(
  'NADs page - OVN secondary localnet',
  // The deployed 5.1-rc.2 plugin crashes with "Cannot read properties of undefined (reading 'children')"
  // on the localnet NAD create form. Leave skipped until this plugin is rebuilt
  // with the fix (createScopeNode / OVN secondary localnet wiring).
  false,
  `describeLocalnet is skipping since the deployed plugin crashes on the localnet NAD form (5.1-rc.2 build); OVN_LOCALNET_NAMES is '${getPublicEnv('OVN_LOCALNET_NAMES') ?? ''}'`,
  () => {
    it('create NAD with secondary localnet network', () => {
      createNAD({ ...NAD_LOCALNET, bridge: physicalNetworkName }, 'secondary localnet');
    });

    it('create NAD with secondary localnet network (YAML view)', () => {
      createNAD({ ...NAD_LOCALNET_YAML, bridge: physicalNetworkName }, 'secondary localnet', true);
    });

    it('delete NAD', () => {
      cy.visitNAD();
      deleteRowFromList(NAD_LOCALNET.name);
    });
  },
);
