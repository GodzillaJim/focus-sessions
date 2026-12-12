import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { type ElectronApplication, type Page, _electron as electron } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const root = path.join(__dirname, '..');
let app: ElectronApplication;
let page: Page;
let scratch: string;
/** Stands in for the person's own data: demo mode must not open it. */
let ownData: string;

/** Opens the demo with its folder in `scratch`, beside a profile that has data. */
async function openDemo() {
  app = await electron.launch({
    args: [path.join(root, 'dist-electron', 'main', 'index.js'), '--no-sandbox', '--demo'],
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      FOCUS_USER_DATA_DIR: ownData,
      TEMP: scratch,
      TMP: scratch,
    },
  });
  page = await app.firstWindow();
}

beforeAll(async () => {
  scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-demo-e2e-'));
  ownData = path.join(scratch, 'own');
  fs.mkdirSync(ownData);
  fs.writeFileSync(path.join(ownData, 'focus-sessions.db'), 'my own data');
  await openDemo();
}, 60000);

afterAll(async () => {
  await app?.close();
  fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
});

describe('demo mode', () => {
  test('opens on weeks of history, without the welcome', async () => {
    // The dashboard, with today and the challenges beside the timer
    await page.getByRole('button', { name: 'Start focus' }).waitFor({ timeout: 20000 });
    await page.getByText('Write before email').first().waitFor({ timeout: 10000 });

    await page.keyboard.press('Control+h');
    await page.getByRole('heading', { name: 'Last 12 weeks' }).waitFor({ timeout: 10000 });
    const daysWithFocus = await page
      .locator('[data-date]')
      .evaluateAll(
        (cells) =>
          cells.filter((c) => !/no focus/i.test(c.getAttribute('aria-label') ?? '')).length,
      );
    expect(daysWithFocus).toBeGreaterThan(50);
    await page.keyboard.press('Escape');
  }, 60000);

  test('says it is a demo, and leaves the rest of Windows to the person’s own copy', async () => {
    const seen = await app.evaluate(({ app: electronApp, BrowserWindow, globalShortcut }) => ({
      title: BrowserWindow.getAllWindows()[0].getTitle(),
      userData: electronApp.getPath('userData'),
      hasShortcut: globalShortcut.isRegistered('CommandOrControl+Shift+Alt+T'),
    }));
    expect(seen.title).toMatch(/^Focus Sessions demo - /);
    expect(path.resolve(seen.userData)).toBe(path.resolve(scratch, 'focus-sessions-demo'));
    expect(seen.hasShortcut).toBe(false);
  });

  test('starts over the next time, and never touches the person’s own data', async () => {
    const challenges = () =>
      page.evaluate(() =>
        (
          globalThis as unknown as Window & {
            electronAPI: import('../electron/ipc/contract').ElectronAPI;
          }
        ).electronAPI.db.challenges.getAll(),
      );
    const before = await challenges();
    await page.evaluate(
      (id) =>
        (
          globalThis as unknown as Window & {
            electronAPI: import('../electron/ipc/contract').ElectronAPI;
          }
        ).electronAPI.db.challenges.delete(id),
      before[0].id,
    );
    expect(await challenges()).toHaveLength(before.length - 1);

    await app.close();
    await openDemo();
    await page.getByRole('button', { name: 'Start focus' }).waitFor({ timeout: 20000 });
    expect(await challenges()).toHaveLength(before.length);

    expect(fs.readdirSync(ownData)).toEqual(['focus-sessions.db']);
    expect(fs.readFileSync(path.join(ownData, 'focus-sessions.db'), 'utf8')).toBe('my own data');
  }, 60000);
});
