import Loggable = Cypress.Loggable;
import Timeoutable = Cypress.Timeoutable;
import Withinable = Cypress.Withinable;
import Shadow = Cypress.Shadow;
import { MINUTE } from '../utils/const/base';

export {};
declare global {
  namespace Cypress {
    interface Chainable {
      byButtonText(selector: string): Chainable;
      byLegacyTestID(selector: string): Chainable;
      byTestActionID(selector: string): Chainable;
      byTestID(
        selector: string,
        options?: Partial<Loggable & Shadow & Timeoutable & Withinable>,
      ): Chainable;
      byTestRows(selector: string): Chainable;
      checkSubTitle(title: string, timeout?: number): void;
      checkTitle(title: string, timeout?: number): void;
      clickBtn(btnTxt: string): void;
      clickNavLink(path: [string, string?]): Chainable;
      clickNextBtn(): void;
      clickSaveBtn(): void;
    }
  }
}

Cypress.Commands.add(
  'byTestID',
  (selector: string, options?: Partial<Loggable & Shadow & Timeoutable & Withinable>) => {
    return cy.get(`[data-test="${selector}"]`, options);
  },
);

Cypress.Commands.add('byLegacyTestID', (selector: string) =>
  cy.get(`[data-test-id="${selector}"]`, { timeout: MINUTE * 3 }),
);

Cypress.Commands.add('byTestRows', (selector: string) =>
  cy.get(`[data-test-rows="${selector}"]`, { timeout: MINUTE }),
);

Cypress.Commands.add('byTestActionID', (selector: string) =>
  cy.get(`[data-test-action="${selector}"]:not(.pf-m-disabled)`),
);

Cypress.Commands.add('clickNavLink', (path: [string, string?]) => {
  cy.get('#page-sidebar').should('be.visible');
  if (path.length === 1) {
    cy.get('#page-sidebar').contains('a[data-test="nav"]', path[0]).click();
    return;
  }
  // Console renders nav sections collapsed, and a section's open state is local
  // component state that resets while plugin-provided nav extensions stream in.
  // Re-expand the owning section whenever the item is hidden instead of
  // clicking the section once up front and waiting out the timeout.
  // Retry until the plugin-contributed link is rendered, then fail with the
  // sidebar inventory: on a cluster whose console does not serve the plugin the
  // alternative is a bare 60s timeout per page with nothing to triage.
  cy.get('#page-sidebar').should(($sidebar) => {
    const labels = $sidebar
      .find('a[data-test="nav"]')
      .toArray()
      .map((element) => (element.textContent ?? '').trim());
    expect(labels, `sidebar nav links (looking for "${path[1]}")`).to.include(path[1]);
  });
  cy.get('#page-sidebar')
    .contains('a[data-test="nav"]', path[1], { timeout: 30000 })
    .should(($link) => {
      if (Cypress.dom.isVisible($link[0])) return;
      // The nav item is a plain `li` inside the section's `li[data-test="nav"]`;
      // the section toggle is that list item's button.
      const $toggle = $link
        .closest('li[data-test="nav"]')
        .children('button[aria-expanded="false"]');
      if ($toggle.length) $toggle[0].click();
      // Fail so the assertion retries: the section needs a tick to open and may
      // collapse again when the nav re-renders.
      expect($link[0], 'nav link visible').to.be.visible;
    })
    .click();
});

Cypress.Commands.add('byButtonText', (selector: string) => cy.contains('button', `${selector}`));

Cypress.Commands.add('clickSaveBtn', () => {
  cy.get('button[data-test="save-button"]').click({ force: true });
});

Cypress.Commands.add('checkTitle', (title: string, timeout?: number) => {
  const t_o = timeout ? timeout : MINUTE * 3;
  cy.contains('h1', title, { timeout: t_o }).should('exist');
});

Cypress.Commands.add('checkSubTitle', (subTitle: string, timeout?: number) => {
  const t_o = timeout ? timeout : MINUTE * 3;
  cy.contains('h2', subTitle, { timeout: t_o }).should('exist');
});

Cypress.Commands.add('clickNextBtn', () => cy.contains('button[type="submit"]', 'Next').click());

Cypress.Commands.add('clickBtn', (btnTxt?: string) => {
  return cy.contains('button[type="submit"]', btnTxt).click();
});
