import { MINUTE } from '../utils/const/base';

export const nameInput = 'input#name';

/**
 * Switch the SyncedEditor create page to its YAML view. The view serialises the
 * form state into a document, so a test can fill the form, review the YAML that
 * is submitted, and create from that view.
 *
 * The editor keeps a snapshot of the form state from when it mounted, so the
 * freshly typed name shows up only after the editor re-syncs; pass the typed
 * name when the caller needs the editor to reflect it (e.g. before submitting).
 */
export const switchToYamlView = (kind: string, expectedName?: string): void => {
  cy.get('#yaml', { timeout: 2 * MINUTE }).check();
  // Monaco concatenates its text nodes, so `kind: X` arrives followed directly by
  // the next key with no word boundary after X.
  cy.get('.ocs-yaml-editor', { timeout: 3 * MINUTE })
    .invoke('text')
    .should('match', new RegExp(`kind:\\s*${kind}`));
  if (expectedName) {
    // Monaco renders the text nodes with irregular spacing, so the raw
    // string `.invoke('text')` returns can run lines together or pad keys
    // (e.g. `name:   foo-bar`); match with an arbitrary-whitespace regex
    // instead of a plain substring.
    cy.get('.ocs-yaml-editor', { timeout: 3 * MINUTE })
      .invoke('text')
      .should('match', new RegExp(`name:\\s*${expectedName}`));
  }
};

/**
 * The create forms re-seed themselves (and regenerate the name) once they resolve
 * the resource kind, which can overwrite a typed value after the keystrokes land.
 * Retype until the value survives a moment.
 */
export const typeStableName = (selector: string, value: string, attempts = 6): void => {
  cy.get(selector).clear();
  // SyncedEditor re-disables the name field during its resync; force the keystrokes
  cy.get(selector).type(value, { force: true });
  // eslint-disable-next-line cypress/no-unnecessary-waiting
  cy.wait(1000);
  cy.get(selector).then(($input) => {
    if (($input.val() as string) === value || attempts <= 0) return;
    typeStableName(selector, value, attempts - 1);
  });
};

export const getRow = (name: string, within: VoidFunction) =>
  cy.byTestRows('resource-row').contains(name).parents('tr').within(within);

export const checkActionMenu = (item: string) => {
  cy.byButtonText('Actions').should('exist').click();
  // PF Dropdown items expose stable data-test-id (e.g. edit-labels-ingresses) with OUIA fallback.
  // Use prefix selector to cover both namespaced new ids and legacy generic ids.
  cy.get('[data-test-id^="edit-labels"], [data-test-id="edit-labels"]', { timeout: 10000 }).should(
    'exist',
  );
  cy.get('[data-test-id^="edit-annotations"], [data-test-id="edit-annotations"]', {
    timeout: 10000,
  }).should('exist');
  // Text guards ensure the deployed UI actually renders the expected labels (not just an id).
  cy.contains('Edit labels').should('exist');
  cy.contains('Edit annotations').should('exist');
  // Edit/Delete for the specific kind: prefer data-test-id, fallback to text (covers singular/plural id variants)
  const lower = item.toLowerCase();
  cy.get('body').then(($body) => {
    const editSel = `[data-test-id="edit-${lower}"], [data-test-id="edit-${lower}s"], [data-test-id^="edit-${lower}"]`;
    if ($body.find(editSel).length) {
      cy.get(editSel).should('exist');
    } else {
      cy.contains(`Edit ${item}`).should('exist');
    }
    const delSel = `[data-test-id="delete-${lower}"], [data-test-id="delete-${lower}s"], [data-test-id^="delete-${lower}"]`;
    if ($body.find(delSel).length) {
      cy.get(delSel).should('exist');
    } else {
      cy.contains(`Delete ${item}`).should('exist');
    }
  });
  // Close dropdown so breadcrumb navigation isn't blocked by overlay
  cy.get('body').type('{esc}', { force: true });
};
