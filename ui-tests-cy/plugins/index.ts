const wp = require('@cypress/webpack-preprocessor');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { execSync } = require('child_process');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Only read kubeadmin-password for console URLs on our own cluster domain.
const TRUSTED_CLUSTER_DOMAIN = 'rhos-psi.cnv-qe.rhood.us';
const CONSOLE_HOST_RE = new RegExp(
  `^https:\\/\\/console-openshift-console\\.apps\\.([a-z0-9][a-z0-9.-]*?)\\.${TRUSTED_CLUSTER_DOMAIN.replace(/\./g, '\\.')}\\/?$`,
);

module.exports = async (on, config) => {
  const options = {
    webpackOptions: {
      module: {
        rules: [
          {
            exclude: /node_modules/,
            loader: 'esbuild-loader',
            test: /\.ts$/,
          },
        ],
      },
      resolve: {
        extensions: ['.ts', '.tsx', '.js'],
      },
    },
  };
  on('file:preprocessor', wp(options));

  let consoleErrorText = null;
  let screenshotIndex = 0;
  const errorDetailsDir = path.resolve(__dirname, '../gui-test-screenshots/error-details');
  const skipLogPath = path.resolve(__dirname, '../gui-test-screenshots/skip-log.txt');

  const isConsoleErrorDetailsShot = (details) => {
    const name = String(details.name || '');
    const shotPath = String(details.path || '');
    return (
      name.includes('console-error-details') ||
      path.basename(shotPath).includes('console-error-details')
    );
  };

  on('task', {
    execOc({ args }) {
      try {
        return execSync(`oc ${args.join(' ')}`, { encoding: 'utf-8', timeout: 300000 });
      } catch {
        return null;
      }
    },
    // Fallback for BRIDGE_KUBEADMIN_PASSWORD when Cypress.env is empty
    // (e.g. allowCypressEnv:false or Jenkins injection race). Reads from
    // process.env first (Jenkins sets it), then from the cluster's
    // kubeadmin-password file on the agent's NFS mount.
    getKubeadminPassword() {
      if (process.env.BRIDGE_KUBEADMIN_PASSWORD) return process.env.BRIDGE_KUBEADMIN_PASSWORD;
      try {
        const base = process.env.BRIDGE_BASE_ADDRESS || '';
        const m = base.match(CONSOLE_HOST_RE);
        if (m) {
          const cluster = m[1];
          const p = path.resolve(
            process.env.HOME || '',
            `rhos-psi.cnv-qe.rhood.us/${cluster}/auth/kubeadmin-password`,
          );
          if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8').trim();
        }
      } catch {
        // ignore
      }
      return null;
    },
    // Surface skip reasons in the CI log and persist them next to the test
    // artifacts so reports can annotate pending tests.
    logSkip(message: string) {
      const line = `[cypress-skip] ${message}`;
      console.log(line);
      try {
        fs.mkdirSync(path.dirname(skipLogPath), { recursive: true });
        fs.appendFileSync(skipLogPath, `${line}\n`);
      } catch {
        // the CI log line above is the primary channel
      }
      return null;
    },
    // Stashed by support/console-error-details.ts immediately before its screenshot.
    setConsoleErrorText(text) {
      consoleErrorText = typeof text === 'string' ? text : '';
      return null;
    },
  });
  // The prefixed png basename exists only after this rename. Write the matching
  // error-details txt here so its filename is that basename with .txt.
  on('after:screenshot', async (details) => {
    const prefix = String(screenshotIndex).padStart(3, '0');
    screenshotIndex += 1;
    const renamed = path.join(
      path.dirname(details.path),
      `${prefix}.${path.basename(details.path)}`,
    );
    const text = isConsoleErrorDetailsShot(details) ? consoleErrorText : null;
    if (isConsoleErrorDetailsShot(details)) {
      consoleErrorText = null;
    }

    await fs.promises.rename(details.path, renamed);

    if (text !== null) {
      const txtPath = path.join(errorDetailsDir, `${path.parse(renamed).name}.txt`);
      await fs.promises.mkdir(errorDetailsDir, { recursive: true });
      await fs.promises.writeFile(txtPath, text, 'utf8');
    }

    return { path: renamed };
  });

  config.baseUrl = `${process.env.BRIDGE_BASE_ADDRESS || 'http://localhost:9000/'}`;

  // Test namespaces must match what setup.sh/cleanup.sh create. Taking them
  // from the ambient process.env meant the CI agent image leaked an old
  // TEST_NS (ingress-test, which does not exist) and every list page rendered
  // its empty state instead of the resource table. Overrides are explicit and
  // prefixed: CYPRESS_TEST_NS=... .
  const DEFAULTS = {
    CUDN_NS: 'cudn-test-ns',
    EMPTY_NS: 'empty-test-ns',
    LOCALNET_NS: 'localnet-test-ns',
    NAD_NS: 'nad-test-ns',
    TEST_NS: 'cy-test-ns',
    TOPO_NS: 'topo-test-ns',
    UDN_NS: 'udn-test-ns',
  };
  const ns = (name) => process.env[`CYPRESS_${name}`] ?? config.expose?.[name] ?? DEFAULTS[name];

  const readFlag = (name) => process.env[name] ?? config.env?.[name] ?? config.expose?.[name];

  // Public configuration: exposed to browser code via Cypress.expose().
  // The NAD form validates the physical network name against the localnet names
  // that NMState reports on NodeNetworkStates (see useOVNBridgeMappings in
  // src/views/nads/form/hooks), so probe that same source: the ovnkube-config
  // ConfigMap carries no bridge-mappings on clusters configured via NNCP/NNS.
  // SR-IOV is optional: the NAD form hides the type when no SriovNetworkNodePolicy exists,
  // so detection gates the SR-IOV suite the same way NMState gates its suite.
  let sriovAvailable = false;
  try {
    const out = execSync('oc get crd sriovnetworknodepolicies.sriovnetwork.openshift.io -o name', {
      encoding: 'utf-8',
      timeout: 15000,
    });
    sriovAvailable = out.trim().length > 0;
  } catch {
    sriovAvailable = false;
  }

  let localnetNames = [];
  try {
    const states = JSON.parse(
      execSync('oc get nodenetworkstate -o json', {
        encoding: 'utf-8',
        timeout: 30000,
      }),
    );
    const names = new Set();
    (states.items || []).forEach((state) => {
      const mappings = state?.status?.currentState?.ovn?.['bridge-mappings'] || [];
      mappings.forEach((mapping) => {
        if (!mapping?.localnet || mapping.state === 'absent') return;
        names.add(String(mapping.localnet));
      });
    });
    localnetNames = [...names];
  } catch {
    // oc unavailable or cluster unreachable — treat as absent
  }

  const exposed = {
    ALLOW_CLUSTER_WRITES: readFlag('ALLOW_CLUSTER_WRITES'),
    HIDE_XHR: readFlag('HIDE_XHR'),
    NON_PRIV: readFlag('NON_PRIV'),
    OVN_LOCALNET_NAMES: localnetNames.join(','),
    RUN_ID: readFlag('RUN_ID'),
    SIMULATE_NMSTATE_ABSENT: readFlag('SIMULATE_NMSTATE_ABSENT'),
    SRIOV_AVAILABLE: String(sriovAvailable),
  };
  Object.keys(DEFAULTS).forEach((name) => {
    exposed[name] = ns(name);
  });
  // Drop unset keys: cypress rejects undefined expose values.
  config.expose = Object.fromEntries(
    Object.entries(exposed).filter(([, value]) => value !== undefined),
  );

  // Sensitive: readable from test code via cy.env() only.
  const kubeadminPassword =
    process.env.BRIDGE_KUBEADMIN_PASSWORD ?? config.env?.BRIDGE_KUBEADMIN_PASSWORD;
  config.env = kubeadminPassword ? { BRIDGE_KUBEADMIN_PASSWORD: kubeadminPassword } : {};
  return config;
};
