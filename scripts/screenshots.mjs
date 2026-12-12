// Takes the README's screenshots: `npm run screenshots`. Opens the app in demo
// mode (electron/main/demoMode.ts), so they show made-up history, never yours,
// and your own copy can stay open. Writes docs/images/*.png.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const images = path.join(root, 'docs', 'images');
const SIZE = { width: 1280, height: 800 };

/**
 * A timezone where it is mid-afternoon now, so today always has sessions in it.
 * The `Etc` names count backwards: Etc/GMT-3 is three hours ahead of UTC.
 */
function afternoonTimezone() {
  const ahead = (15 - new Date().getUTCHours() + 24) % 24;
  const offset = ahead > 12 ? ahead - 24 : ahead;
  return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
}

/** Runs the timer for `minutes` on a fast clock, in steps short enough not to look like sleep. */
async function runFor(page, minutes) {
  // Away from Start: the controls recede while a session runs, unless they're in use
  await page.evaluate(() => globalThis.document.activeElement?.blur());
  await page.mouse.move(SIZE.width / 2, 4);
  for (let s = 0; s < minutes * 60; s += 25) await page.clock.fastForward(25_000);
  await page.clock.runFor(2000);
}

async function chooseLayout(page, layout) {
  await page.evaluate(async (value) => {
    const { kv } = globalThis.electronAPI.db;
    const state = await kv.get('app_state');
    await kv.set('app_state', { ...state, settings: { ...state.settings, layout: value } });
  }, layout);
  await page.reload();
  await page.getByRole('button', { name: 'Start focus' }).waitFor();
}

const shots = {
  /** A session on the way up, in the layout with today beside it. */
  async 'dashboard-dark'(page) {
    await chooseLayout(page, 'dashboard');
    await page.getByRole('button', { name: 'Start focus' }).click();
    await page.getByTestId('climb-scene').waitFor();
    await runFor(page, 11);
  },
  async 'zen-light'(page) {
    await chooseLayout(page, 'zen');
    await page.getByRole('button', { name: 'Start focus' }).click();
    await page.getByTestId('climb-scene').waitFor();
    await runFor(page, 16);
  },
  async 'history-light'(page) {
    await chooseLayout(page, 'zen');
    await page.keyboard.press('Control+h');
    await page.getByRole('heading', { name: 'Last 30 days' }).waitFor();
    await page.clock.runFor(2000);
  },
  async 'challenges-dark'(page) {
    await chooseLayout(page, 'dashboard');
    await page.keyboard.press('Control+4');
    await page.getByText('Walk at lunch').first().waitFor();
    await page.clock.runFor(2000);
  },
};

if (!process.argv.includes('--no-build')) {
  console.log('Building the app…');
  execSync('npx vite build', { cwd: root, stdio: 'ignore' });
}
fs.mkdirSync(images, { recursive: true });
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-screenshots-'));
const timezone = afternoonTimezone();

try {
  for (const [name, setUp] of Object.entries(shots)) {
    const app = await electron.launch({
      args: ['.', '--demo', '--force-device-scale-factor=2'],
      cwd: root,
      // Its own temporary folder, beside any demo that is open
      env: { ...process.env, NODE_ENV: 'test', TEMP: scratch, TMP: scratch, TZ: timezone },
      timezoneId: timezone,
      colorScheme: name.endsWith('-dark') ? 'dark' : 'light',
    });
    try {
      const page = await app.firstWindow();
      await app.evaluate(({ BrowserWindow }, size) => {
        BrowserWindow.getAllWindows()[0].setContentSize(size.width, size.height);
      }, SIZE);
      await page.clock.install();
      await setUp(page);
      // Animations run on the real clock: let the last one finish
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const file = path.join(images, `${name}.png`);
      await page.screenshot({ path: file });
      console.log(`${path.relative(root, file)}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
    } finally {
      await app.close();
    }
  }
} finally {
  fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
}
