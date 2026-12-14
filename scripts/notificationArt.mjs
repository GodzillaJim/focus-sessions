// Draws the notifications' pictures: `npm run notification-art`. They use the
// climber, tent and colours of the scene behind the timer, so run it again after
// changing those. Writes build/notifications/<pose>-<light|dark>.png, which the
// app hands to Windows. Uses Microsoft Edge, which is part of Windows, unseen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'build', 'notifications');
/** Windows shows a picture 48 px wide, or up to 192 on a screen scaled to 400%. */
const SIZE = 192;

/** Each picture: how high the sky is (0 at the foot, 1 at the summit), its ground and its figures. */
const pictures = {
  climbing: {
    height: 0.35,
    sun: [37.5, 11],
    ground: 'M0 43L14 36.6L28 32.6L34 29.2L48 20V48H0Z',
    figures: ({ Climber, tokens }) =>
      h(
        'g',
        { transform: 'translate(20.5 35) scale(1.18)' },
        h(Climber, { pose: 'climbing', stride: 1.2, slope: 0.75, tokens }),
      ),
  },
  resting: {
    height: 0.6,
    sun: [39, 12],
    ground: 'M0 41L10 38H40L48 34V48H0Z',
    figures: ({ Climber, Tent, tokens }) => [
      h(Tent, { key: 'tent', at: [35, -37.5], reached: true, size: 1.5, tokens }),
      h(
        'g',
        { key: 'climber', transform: 'translate(14.5 38.5) scale(1.22)' },
        h(Climber, { pose: 'sitting', stride: 0, slope: 0, tokens }),
      ),
    ],
  },
  summit: {
    height: 1,
    sun: [10, 30],
    ground: 'M0 48L21 39.5L48 48Z',
    figures: ({ Climber, tokens }) =>
      h(
        'g',
        { transform: 'translate(20 40.5) scale(.84)' },
        h(Climber, { pose: 'summit', stride: 0, slope: 0, tokens }),
      ),
  },
};

function Picture({ picture, tokens, skyAt, parts }) {
  const { scenery } = tokens;
  const sky = skyAt(scenery, picture.height);
  const fade = (id, [from, to]) =>
    h(
      'linearGradient',
      { id, x1: 0, x2: 0, y1: 0, y2: 1 },
      h('stop', { stopColor: from }),
      h('stop', { offset: 1, stopColor: to }),
    );
  return h(
    'svg',
    { xmlns: 'http://www.w3.org/2000/svg', width: SIZE, height: SIZE, viewBox: '0 0 48 48' },
    h(
      'defs',
      null,
      fade('sky', [sky.upper, sky.horizon]),
      fade('ground', scenery.mountain),
      h('clipPath', { id: 'tile' }, h('rect', { width: 48, height: 48, rx: 9 })),
    ),
    h(
      'g',
      { clipPath: 'url(#tile)' },
      h('rect', { width: 48, height: 48, fill: 'url(#sky)' }),
      h('circle', { cx: picture.sun[0], cy: picture.sun[1], r: 4.5, fill: sky.sun }),
      h('path', { d: picture.ground, fill: 'url(#ground)' }),
      picture.figures({ ...parts, tokens }),
    ),
  );
}

// Only to load the app's TypeScript; the app's own config would clear its build
const vite = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
  resolve: { alias: { '@': path.join(root, 'src') } },
});
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const parts = await vite.ssrLoadModule('/src/components/timer/Climber.tsx');
  const { colorScheme } = await vite.ssrLoadModule('/src/theme/tokens.ts');
  const { skyAt } = await vite.ssrLoadModule('/src/features/climb/sky.ts');
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
  fs.mkdirSync(out, { recursive: true });
  for (const [name, picture] of Object.entries(pictures)) {
    for (const mode of ['light', 'dark']) {
      const tokens = colorScheme(mode === 'dark');
      const svg = renderToStaticMarkup(h(Picture, { picture, tokens, skyAt, parts }));
      await page.setContent(
        `<style>body{margin:0}svg{display:block}*{animation:none!important}</style>${svg}`,
      );
      const file = path.join(out, `${name}-${mode}.png`);
      await page.screenshot({ path: file, omitBackground: true });
      console.log(`  ${path.relative(root, file)}`);
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
