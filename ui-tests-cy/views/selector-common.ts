import { MINUTE } from '../utils/const/base';

export const row = '[data-test-rows="resource-row"]';
export const deleteConfirm = '[data-test="confirm-action"]';

// Match a row whose cell with the given name equals `name` exactly. The
export const rowMatching = (name: string): Cypress.Chainable<JQuery<HTMLElement>> => {
  // 5.x rows carry the resource name in a ResourceLink inside
  // .co-resource-item__resource-name; other cells (kind label, status glyphs)
  // are noise, so match that link instead of raw cell text.
  const match = (_: number, element: HTMLElement) => {
    const nameLink = element.querySelector('.co-resource-item__resource-name');
    if (nameLink) return (nameLink.textContent ?? '').trim() === name;
    return Array.from(
      element.querySelectorAll('td, th, [role="cell"], [role="gridcell"], [data-label]'),
    ).some((cell) => (cell.textContent ?? '').trim() === name);
  };
  return cy
    .get(row, { timeout: 2 * MINUTE })
    .then(($rows) => $rows.filter(match))
    .should('have.length.above', 0);
};

export const deleteRowFromList = (name: string, attempts = 4): void => {
  // The kebab on this build occasionally never opens a menu (freshly mounted
  // table, slow cluster); click until the menu actually renders.
  const kebab =
    '.pf-v6-c-table__action button, [data-ouia-component-type="PF6/MenuToggle"], button[aria-label="Actions"], .pf-v6-c-menu-toggle button, button.pf-v6-c-menu-toggle';
  const clickKebab = (left: number): void => {
    rowMatching(name).find(kebab).first().click();
    // eslint-disable-next-line cypress/no-unnecessary-waiting
    cy.wait(800);
    cy.then(() => {
      const open =
        Cypress.$('.pf-v6-c-menu__list, [role="menuitem"]').filter(':visible').length > 0;
      if (!open && left > 0) clickKebab(left - 1);
    });
  };
  clickKebab(attempts);
  cy.get('.pf-v6-c-menu__list, [role="menuitem"]', { timeout: 5 * MINUTE })
    .filter(':visible')
    .find('[role="menuitem"]')
    .then(($buttons) => {
      const $delete = $buttons.filter((_, element) =>
        (element.textContent ?? '').trim().toLowerCase().startsWith('delete'),
      );
      if ($delete.length) {
        cy.wrap($delete.first()).click();
        return;
      }
      if (attempts <= 0) throw new Error(`no Delete action for ${name}`);
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(1000);
      deleteRowFromList(name, attempts - 1);
    });
  cy.get(deleteConfirm, { timeout: 2 * MINUTE }).click();
  // The list can keep the row until its watch fires after a delete; reload
  // instead of waiting for the watch.
  cy.reload();
  cy.contains(row, name, { timeout: 2 * MINUTE }).should('not.exist');
};
export const actionsBtn = 'button.pf-v6-c-menu-toggle.pf-m-plain';
export const itemCreateBtn = '[data-test="item-create"]';
export const labelContent = '.pf-v6-c-label__content';
export const brCrumbItem = '[aria-label="Breadcrumb"]';
export const itemFilter = '[data-test-id="item-filter"]';
export const createBtn = '#save-changes';
export const confirmBtn = '[data-test="confirm-action"]';
export const dropDownItem = '.pf-v6-c-dropdown__menu-item';

export const ingressHeader = '#ingress-header';
export const egressHeader = '#egress-header';
export const ingressOff = '#denyAllIngress';
export const egressOff = '#denyAllEgress';
