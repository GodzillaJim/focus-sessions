import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright';
import { build, preview, type PreviewServer } from 'vite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { expectedArtifacts } from '../scripts/releaseSteps.mjs';

/**
 * The landing page (site/), built as it is deployed and opened in Edge, which
 * every Windows has. The look is checked by eye; this covers what must not break.
 */
const root = path.join(__dirname, '..');
const configFile = path.join(root, 'site', 'vite.config.ts');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const axeSource = fs.readFileSync(createRequire(__filename).resolve('axe-core/axe.min.js'), 'utf8');

let outDir: string;
let server: PreviewServer;
let browser: Browser;
let url: string;

/** Opens the page and collects what went wrong and who it talked to. */
async function open(width: number, height: number, options: BrowserContextOptions = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: 'reduce',
    ...options,
  });
  const page = await context.newPage();
  const problems: string[] = [];
  const hosts = new Set<string>();
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  page.on('request', (r) => {
    if (r.url().startsWith('http')) hosts.add(new URL(r.url()).origin);
  });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  return { page, problems, hosts, close: () => context.close() };
}

const slider = (page: Page) => page.getByRole('slider', { name: 'Time into the session' });

beforeAll(async () => {
  outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-site-'));
  await build({ configFile, logLevel: 'error', build: { outDir, emptyOutDir: true } });
  server = await preview({
    configFile,
    logLevel: 'error',
    build: { outDir },
    preview: { host: '127.0.0.1', port: 53200 },
  });
  url = server.resolvedUrls!.local[0];
  browser = await chromium.launch({ channel: 'msedge' });
}, 60_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
  fs.rmSync(outDir, { recursive: true, force: true });
});

describe('landing page', () => {
  test('loads without errors and contacts nobody but its own host', async () => {
    const { page, problems, hosts, close } = await open(1366, 768);
    expect(problems).toEqual([]);
    expect([...hosts]).toEqual([new URL(url).origin]);
    // The lettering is in the page's own files, not whatever the visitor has
    const fonts = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
    );
    expect(fonts.join()).toContain('National Park');
    expect(fs.existsSync(path.join(outDir, 'national-park-licence.txt'))).toBe(true);
    await close();
  });

  test('both download buttons fetch the installer of this version', async () => {
    const { page, close } = await open(1366, 768);
    const links = page.getByRole('link', { name: 'Download for Windows' });
    const hrefs = await links.evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href));
    const { setup } = expectedArtifacts(version);
    const wanted = `https://github.com/GodzillaJim/focus-sessions/releases/download/v${version}/${setup}`;
    expect(hrefs).toEqual([wanted, wanted]);
    expect(await page.content()).not.toContain('%VERSION%');
    await close();
  });

  test('the length picked changes the plan and the notifications', async () => {
    const { page, close } = await open(1366, 768);
    await page.getByRole('heading', { name: 'Nine notifications in two hours' }).waitFor();
    await page.getByRole('radio', { name: '45 min' }).check({ force: true });
    expect(await page.locator('#plan').textContent()).toMatch(/two blocks of focus/);
    await page.getByRole('heading', { name: /notifications in 45 minutes$/ }).waitFor();
    expect(await page.locator('#notices .note').last().textContent()).toContain('Session done');
    await close();
  });

  test('the climber moves with the keyboard and by dragging', async () => {
    const { page, close } = await open(1366, 768);
    const at = () => slider(page).getAttribute('aria-valuetext');
    const scene = page.getByRole('img', { name: /^The climb:/ });
    const start = await scene.getAttribute('aria-label');

    await slider(page).focus();
    await page.keyboard.press('End');
    expect(await at()).toMatch(/Done$/);
    expect(await scene.getAttribute('aria-label')).not.toBe(start);

    const box = (await page.locator('#handle').boundingBox())!;
    await page.mouse.move(box.x + 32, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x - 300, box.y + 80, { steps: 5 });
    await page.mouse.up();
    expect(await at()).toMatch(/left$/);
    expect((await page.locator('#handle').boundingBox())!.x).toBeLessThan(box.x - 250);
    await close();
  });

  for (const [width, height] of [
    [1366, 650],
    [390, 844],
    [320, 640],
  ]) {
    test(`fits and passes WCAG 2.1 AA at ${width} by ${height}`, async () => {
      const { page, close } = await open(width, height);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBe(0);
      // On a laptop the slider is in view without scrolling
      if (width > 700) {
        const box = (await slider(page).boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(height);
      }
      await page.evaluate(axeSource);
      const found = await page.evaluate(async () => {
        const { axe } = window as unknown as {
          axe: { run: (o: object) => Promise<{ violations: { id: string; nodes: object[] }[] }> };
        };
        const { violations } = await axe.run({
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'],
        });
        return violations.map((v) => `${v.id}: ${JSON.stringify(v.nodes[0])}`);
      });
      expect(found).toEqual([]);
      await close();
    });
  }

  test('the focus ring shows against what is around each download button', async () => {
    const { page, close } = await open(1366, 768);
    for (const [area, light] of [
      ['.ask', false],
      ['.night', true],
    ] as const) {
      const button = page.locator(`${area} .button`);
      await button.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      const ring = await button.evaluate((el) => {
        const s = getComputedStyle(el);
        return { style: s.outlineStyle, red: Number(s.outlineColor.match(/\d+/)![0]) };
      });
      expect(ring.style).toBe('solid');
      // Dark on the sunset, light on the night
      expect(ring.red > 128).toBe(light);
    }
    await close();
  });

  test('without JavaScript it still says what it is and offers the download', async () => {
    const { page, close } = await open(1366, 768, { javaScriptEnabled: false });
    expect(await page.getByRole('heading', { level: 1 }).isVisible()).toBe(true);
    expect(await page.getByText('a free timer for Windows').isVisible()).toBe(true);
    expect(await page.getByRole('link', { name: 'Download for Windows' }).count()).toBe(2);
    expect(await page.locator('.scrub').isVisible()).toBe(false);
    // The words are on the sunset, not on the dark ground
    expect(
      await page.locator('.hero').evaluate((el) => getComputedStyle(el).backgroundImage),
    ).toContain('gradient');
    await close();
  });
});
