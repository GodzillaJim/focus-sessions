import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { type ElectronApplication, type Page, _electron as electron } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const root = path.join(__dirname, '..');
let app: ElectronApplication;
let page: Page;
let userDataDir: string;

async function open() {
  app = await electron.launch({
    args: [path.join(root, 'dist-electron', 'main', 'index.js'), '--no-sandbox'],
    cwd: root,
    env: { ...process.env, NODE_ENV: 'test', FOCUS_USER_DATA_DIR: userDataDir },
  });
  page = await app.firstWindow();
}

beforeAll(async () => {
  userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-tool-history-'));
  await open();
  await page.getByRole('button', { name: 'Get started' }).click({ timeout: 20000 });
}, 60000);

afterAll(async () => {
  await app?.close();
  fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
});

/** A time as the app writes it (12h). */
const clockTime = (at: number) =>
  new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

describe('timer history', () => {
  test('a timer that ends unnoticed says when it ended, also after a restart', async () => {
    await page.getByRole('tab', { name: 'Timer' }).click({ timeout: 20000 });
    await page.getByRole('button', { name: '1 min', exact: true }).click();
    await page.clock.install();
    await page.getByRole('button', { name: 'Start timer' }).click();
    const started = await page.evaluate(() => Date.now());
    // Three hours pass in one go, as when the computer sleeps
    await page.clock.fastForward(3 * 60 * 60_000);

    const last = page.getByText(/^1 min timer ended /);
    await last.waitFor({ timeout: 10000 });
    // The click and the reading can fall either side of a minute
    const ends = [started, started - 1000].map((at) => clockTime(at + 60_000));
    const told = (await last.textContent())!;
    expect(ends.filter((end) => told.endsWith(`at ${end}`))).not.toEqual([]);

    await app.close();
    await open();
    await page.getByRole('tab', { name: 'Timer' }).click({ timeout: 20000 });
    await page.getByText(told.replace(/ (yesterday )?at .*/, '')).waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: 'Earlier timers' }).click();
    const row = page.getByRole('dialog', { name: 'Earlier timers' }).getByRole('listitem');
    expect(await row.count()).toBe(1);
    expect(ends.some((end) => told.includes(end))).toBe(true);
    expect(await row.textContent()).toContain(`Ended ${ends.find((end) => told.endsWith(end))}`);
  }, 60000);
});
