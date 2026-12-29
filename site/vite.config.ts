import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import { onlyCurrentNews } from './news.ts';

const root = path.resolve(import.meta.dirname, '..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
const { version } = JSON.parse(read('package.json'));

/**
 * The landing page. It shares the timer engine and the climb with the app
 * (src/), and its pictures with the README and the notifications.
 */
export default defineConfig({
  root: import.meta.dirname,
  // Works at any address, so also under github.io/focus-sessions/
  base: './',
  css: { postcss: { plugins: [] } },
  resolve: { alias: { '@': path.join(root, 'src') } },
  plugins: [
    {
      name: 'version',
      transformIndexHtml: (html) => onlyCurrentNews(html, version).replaceAll('%VERSION%', version),
    },
    {
      name: 'font-licence',
      // The Open Font License asks for its text to travel with the font
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'national-park-licence.txt',
          source: read('node_modules/@fontsource-variable/national-park/LICENSE'),
        });
      },
    },
  ],
  build: { modulePreload: false },
});
