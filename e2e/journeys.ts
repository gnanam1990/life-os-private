import type { Page } from 'playwright';

// Browser journeys against the real service and the real web bundle: every
// Library screen loads, and one case goes from opening to its recorded outcome.

type Check = (name: string, cond: boolean, detail?: string) => void;

const NAV = ['Today', 'Cases', 'Plans', 'Watchlist', 'Decisions', 'Workspaces', 'Vaults'];

function inDays(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

async function bodyText(page: Page): Promise<string> {
  return page.evaluate(() => document.body.innerText);
}

/**
 * Waits for the page to finish loading. `networkidle` is reached once per page load, so after a
 * hash navigation it returns at once; screens, case tabs and cards also load their code on first
 * use. So this also waits until no loading status (a skeleton's or a screen's "Loading ...") is
 * left, up to 15 s, and lets the checks that follow report what is still missing.
 */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page
    .waitForFunction(() => ![...document.querySelectorAll('[role="status"]')].some((el) => /^\s*Loading/.test(el.textContent ?? '')), undefined, { timeout: 15_000 })
    .catch(() => undefined);
  await page.waitForTimeout(300);
}

/**
 * Opens a Library page from the conversation sidebar: the wide sidebar when it shows, otherwise
 * the drawer the 80 rail opens (the default 1280 viewport is the medium layout).
 */
async function openLibrary(page: Page, name: string): Promise<void> {
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
  let scope = sidebar;
  if (!(await sidebar.isVisible())) {
    await page.getByRole('navigation', { name: 'Rail' }).getByRole('button', { name: 'Show conversations and the Library' }).click();
    scope = page.getByRole('dialog', { name: 'Conversations' });
  }
  const library = scope.getByRole('navigation', { name: 'Library' });
  if (!(await library.isVisible())) await scope.getByRole('button', { name: 'Library', exact: true }).click();
  await library.getByRole('link', { name, exact: true }).click();
}

export async function navJourney(page: Page, check: Check): Promise<void> {
  for (const name of NAV) {
    await openLibrary(page, name);
    await settle(page);
    const text = await bodyText(page);
    check(`T13 nav ${name} loads without a load failure`, !/Could not load/i.test(text) && text.length > 40, text.slice(0, 160));
  }
  await page.getByRole('button', { name: /^Approvals/ }).first().click();
  await settle(page);
  const approvals = await bodyText(page);
  check('T13 top bar Approvals loads without a load failure', !/Could not load/i.test(approvals) && approvals.length > 40, approvals.slice(0, 160));
  for (const [label, hash] of [['Memory', '#/decisions/memory'], ['Scorecard', '#/decisions/scorecard'], ['Recovery', '#/recovery'], ['New workspace', '#/workspaces/new'], ['Ask about a document', '#/voice']] as const) {
    await page.goto(new URL(hash, page.url()).toString());
    await settle(page);
    const text = await bodyText(page);
    check(`T13 ${label} screen loads`, !/Could not load/i.test(text) && text.length > 40, text.slice(0, 160));
  }
}

async function fillAndSubmit(page: Page, form: string, fields: Record<string, string>, button: string): Promise<void> {
  const scope = page.getByRole('form', { name: form });
  for (const [label, value] of Object.entries(fields)) await scope.getByLabel(label, { exact: false }).fill(value);
  await scope.getByRole('button', { name: button }).click();
  await settle(page);
}

async function openTab(page: Page, tab: string): Promise<string> {
  await page.getByRole('navigation', { name: 'Case steps' }).getByRole('link', { name: tab }).click();
  await settle(page);
  return bodyText(page);
}

export async function caseJourney(page: Page, check: Check): Promise<void> {
  await page.getByRole('button', { name: 'Open a case', exact: true }).click();
  await page.getByLabel('What changed?').fill('Washing machine drum is noisy');
  await page.getByRole('button', { name: 'Open the case' }).click();
  await page.waitForURL(/#\/cases\/case_[0-9A-Z]{26}\/capture/);
  await settle(page);
  check('T14 opening a case lands on its own address', /#\/cases\/case_/.test(page.url()), page.url());
  // The case joins the vault's existing home workspace: the thread journey made one named Home chat.
  check('T14 the case header names its workspace', /Cases \/ (Home chat|Home assets and repair)/.test(await bodyText(page)));

  await fillAndSubmit(page, 'Budget', { 'Money available': '50000', 'Tight below': '5000' }, 'Save budget');
  await fillAndSubmit(page, 'Repair quote', { 'Quote (': '12000', Includes: 'labour, drum bearing', 'Valid until': inDays(10) }, 'Save quote');
  await fillAndSubmit(page, 'Add a commitment', { Name: 'School fees', 'Amount (': '20000' }, 'Add commitment');
  const captured = await bodyText(page);
  check('T15 typed figures are stored and shown', captured.includes('Stored:') && captured.includes('School fees'), captured.slice(0, 300));

  await openTab(page, 'Compare offers');
  await fillAndSubmit(page, 'Enter an offer', { Item: 'Front load washer 8 kg', Store: 'Store A', 'Price (': '32000', 'Delivery (': '0', 'Installation (': '500', 'Listing link': 'https://example.com/listing/washer-8kg' }, 'Save offer');
  check('T16 a manual offer appears in the comparison', (await bodyText(page)).includes('Store A'));

  const plan = await openTab(page, 'Plan impact');
  check('T17 plan impact computes in the page', /repair/i.test(plan) && /replace/i.test(plan), plan.slice(0, 300));
  const opinions = await openTab(page, 'Opinions');
  check('T18 opinions show the three stances', opinions.includes('Advisor') && opinions.includes('Challenger') && opinions.includes('Mirror'));

  await openTab(page, 'Decide');
  await page.getByRole('radio', { name: /Repair/ }).first().check();
  await page.getByLabel('Reason').fill('The quote is well inside the budget');
  await page.getByLabel('Check-in date').fill(inDays(30));
  await page.getByRole('button', { name: 'Save decision' }).click();
  await settle(page);
  check('T19 the decision is saved as a fixed record', (await bodyText(page)).includes('You chose'));

  await openTab(page, 'Outcome');
  await fillAndSubmit(page, 'Record the outcome', { 'What happened': 'Repaired, running quietly' }, 'Save the outcome');
  check('T20 the outcome closes the case', (await bodyText(page)).includes('The case is closed'));

  const receipt = await openTab(page, 'Receipt');
  check('T21 the case receipt and progress load', receipt.includes('Agent progress') && !/Could not load/i.test(receipt), receipt.slice(0, 200));

  await openLibrary(page, 'Decisions');
  await settle(page);
  check('T22 the decision is listed under Decisions', (await bodyText(page)).includes('Washing machine drum is noisy'));
}
