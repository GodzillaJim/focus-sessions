// `npm run site:deploy`: put the landing page (site/) live on GitHub Pages.
//
//   npm run site:deploy                 from a clean checkout of origin/main
//   npm run site:deploy -- --dry-run    build and check, publish nothing
//
// Builds the page and pushes it as one commit to the gh-pages branch, which
// GitHub Pages serves. `npm run release` runs this too, so the download
// buttons follow the newest version. The commit is made without a checkout:
// your files and branch are left alone.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { expectedArtifacts } from './releaseSteps.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dryRun = process.argv.includes('--dry-run');
const SITE = 'https://godzillajim.github.io/focus-sessions/';
const BRANCH = 'gh-pages';

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-site-'));
const outDir = path.join(work, 'page');
const git = (args, env = {}) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();

try {
  git(['fetch', '--quiet', 'origin']);
  const head = git(['rev-parse', 'HEAD']);
  const problems = [];
  if (git(['status', '--porcelain'])) problems.push('There are uncommitted changes.');
  if (head !== git(['rev-parse', 'origin/main'])) problems.push('HEAD is not origin/main.');

  // The buttons must lead to a file that exists
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const installer = `https://github.com/GodzillaJim/focus-sessions/releases/download/v${version}/${expectedArtifacts(version).setup}`;
  const { status } = await fetch(installer, { method: 'HEAD' });
  if (status !== 200) problems.push(`The installer of ${version} is not published (${status}).`);

  for (const problem of problems) console.log(`  ${dryRun ? '!' : '✖'} ${problem}`);
  if (problems.length > 0 && !dryRun) throw new Error('Not deploying until these are fixed.');

  await build({
    configFile: path.join(root, 'site', 'vite.config.ts'),
    logLevel: 'warn',
    build: { outDir, emptyOutDir: true },
  });
  // Serve the files as they are, without GitHub's Jekyll step
  fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

  if (dryRun) {
    console.log('✔ Dry run done: the page builds. Nothing was published.');
  } else {
    // An index of its own, so the real one is never touched
    const env = { GIT_INDEX_FILE: path.join(work, 'index') };
    git(['--work-tree', outDir, 'add', '--all', '--force', '.'], env);
    const tree = git(['write-tree'], env);
    const parent = git(['ls-remote', '--heads', 'origin', BRANCH]).split(/\s/)[0];
    if (parent && git(['rev-parse', `${parent}^{tree}`]) === tree) {
      console.log(`✔ ${SITE} is already up to date.`);
    } else {
      const commit = git([
        'commit-tree',
        tree,
        ...(parent ? ['-p', parent] : []),
        '-m',
        `docs: landing page for ${version}, from ${head.slice(0, 7)}`,
      ]);
      git(['push', '--quiet', 'origin', `${commit}:refs/heads/${BRANCH}`]);
      console.log(
        `✔ Pushed the page for ${version}. GitHub shows it at ${SITE} in a minute or two.`,
      );
    }
  }
} catch (error) {
  console.error(`✖ ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
