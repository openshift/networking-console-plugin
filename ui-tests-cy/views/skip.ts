/**
 * Capture the current page when a test is skipped because the console failed
 * to render what it needs. The screenshot lands in the suite's screenshots
 * folder next to the usual failure shots.
 */
export const screenshotOnSkip = (name: string): void => {
  const safe =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'skip';
  cy.get('body', { log: false });
  cy.screenshot(`skip-${safe}`);
};
