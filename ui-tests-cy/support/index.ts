import './login';
import './selectors';
import './commands';
import './nav';
import './console-error-details';

import { getPublicEnvFlag } from './env';

export { checkErrors } from './check-errors';

Cypress.on('uncaught:exception', (err) => {
  if (err.message.includes('ResizeObserver') || err.message.includes('Script error')) {
    return false;
  }
  // patternfly/console teardown throws this when a watch is disposed while a
  // view re-renders (seen on the NetworkPolicy page). It is not ours to fix and
  // must not fail the test.
  if (err.message.includes('Model is disposed')) {
    return false;
  }
});
if (getPublicEnvFlag('HIDE_XHR')) {
  const origLog = Cypress.log;
  Cypress.log = function (opts, ...other) {
    if (opts.displayName === 'fetch' || opts.displayName === 'xhr') {
      return;
    }
    return origLog(opts, ...other);
  };
}
