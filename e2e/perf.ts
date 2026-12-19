import type { Page } from 'playwright';

// Performance budgets on the real thread screen (D-motion): opening a conversation moves
// nothing after it paints (CLS about zero), and sending a message never blocks the page
// with a long task. The browser's own PerformanceObserver measures both.

type Check = (name: string, cond: boolean, detail?: string) => void;

interface PerfWindow {
  __lifeosPerf?: { cls: number; longTasks: number[]; mark: number };
}

/** Installed before any page script runs, so the first shift and task are seen. */
export function observePerformance(): void {
  const perf = { cls: 0, longTasks: [] as number[], mark: 0 };
  (globalThis as PerfWindow).__lifeosPerf = perf;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & {
      value: number;
      hadRecentInput: boolean;
    })[]) {
      if (!entry.hadRecentInput) perf.cls += entry.value;
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      if (entry.startTime >= perf.mark) perf.longTasks.push(Math.round(entry.duration));
  }).observe({ type: 'longtask', buffered: true });
}

const CLS_BUDGET = 0.02;
const composer = (page: Page) => page.getByPlaceholder(/Describe a decision/);
const LONG_TASK_MS = 50;

export async function perfJourney(page: Page, check: Check, webBase: string): Promise<void> {
  // The owner's first message starts the conversation from the new-chat screen.
  await page.goto(`${webBase}/#/`);
  try {
    await composer(page).waitFor({ timeout: 15_000 });
    // A fresh profile asks for market and currency once before the first message.
    const market = page.getByLabel('Market (two letters)');
    const asked = await market.waitFor({ timeout: 5_000 }).then(
      () => true,
      () => false,
    );
    if (asked) {
      await market.fill('IN');
      await page.getByLabel('Currency (three letters)').fill('INR');
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await market.waitFor({ state: 'hidden', timeout: 10_000 });
    }
    await page.waitForFunction(
      () => document.querySelector('button[aria-label="Send"]') !== null,
      undefined,
      { timeout: 15_000 },
    );
    await composer(page).fill('Washing machine is noisy, repair quote 240');
    await page.getByRole('button', { name: 'Send' }).click();
    await page.waitForURL(/#\/t\//, { timeout: 15_000 });
  } catch (error) {
    const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
    check(
      'T32 a conversation starts from the new-chat screen',
      false,
      `${String(error).split('\n')[0]} | ${page.url()} | ${text.slice(-300)}`,
    );
    return;
  }
  await page.waitForTimeout(3000);

  // Open it again from cold: the observer starts before the first paint.
  await page.reload();
  await composer(page).waitFor({ timeout: 15_000 });
  await page.waitForTimeout(1500);
  const cls = await page.evaluate(() => (globalThis as PerfWindow).__lifeosPerf?.cls ?? -1);
  check(
    `T32 opening a conversation shifts nothing (CLS ${cls.toFixed(3)} <= ${CLS_BUDGET})`,
    cls >= 0 && cls <= CLS_BUDGET,
    String(cls),
  );

  await page.evaluate(() => {
    const perf = (globalThis as PerfWindow).__lifeosPerf;
    if (perf !== undefined) {
      perf.mark = performance.now();
      perf.longTasks = [];
    }
  });
  await composer(page).fill('What should I check before I decide?');
  await page.getByRole('button', { name: 'Send' }).click();
  await page.waitForTimeout(3000);
  const tasks = await page.evaluate(() => (globalThis as PerfWindow).__lifeosPerf?.longTasks ?? []);
  const worst = tasks.length === 0 ? 0 : Math.max(...tasks);
  check(
    `T33 sending a message runs no long task (worst ${worst} ms < ${LONG_TASK_MS} ms)`,
    worst < LONG_TASK_MS,
    tasks.join(','),
  );
}
