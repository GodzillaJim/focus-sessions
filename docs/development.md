# Development

How to build, check and find your way around Focus Sessions. To propose a change, start with
[CONTRIBUTING.md](../CONTRIBUTING.md).

- [architecture.md](architecture.md): how the parts fit together
- [data-model.md](data-model.md): what is stored, for how long, and how the schema changes
- [ipc.md](ipc.md): the calls between the renderer and the main process
- [testing.md](testing.md): what is tested and how

## Build from source

**Prerequisites:** Windows 10 or later, Node.js 22 (see `.nvmrc`) and npm.

```bash
git clone https://github.com/GodzillaJim/focus-sessions.git
cd focus-sessions
npm ci          # installs locked dependencies and rebuilds better-sqlite3 for Electron
npm run dev     # starts Vite and launches the app with hot reload
```

### Your data

Your data lives in a `focus-sessions.db` SQLite file in the app's folder under `%APPDATA%`. Before a schema upgrade, the app saves a copy to `backups\` in the same folder (the last 10 are kept). Updates keep your data, and uninstalling asks whether to keep or delete it.

A run from source uses this same folder, so it opens your real history, and it quits at once if your
installed copy is running. Set `FOCUS_USER_DATA_DIR` to another folder to keep them apart
([example](../CONTRIBUTING.md#set-up)), or use `npm run demo`.

Logs from both processes go to `logs\main.log` in the same folder (rotated to `main.old.log`
at 5 MB). App code logs through `createLogger(scope)` from `src/services/logger.ts` (renderer)
or `electron/main/logger.ts` (main); `console.*` is a lint error.

### Build an installer

```bash
npm run dist      # NSIS installer + portable .exe in release/<version>/, nothing published
npm run smoke     # try that build: it starts, saves a session and loads its updater
npm run release   # check, bump, build, tag and publish a GitHub Release (docs/releasing.md)
```

## Checks

There is no hosted CI: checks run locally. **Run `npm run check` before every push** — it must pass
before a PR is merged.

```bash
npm run check       # everything below, in order; stops at the first failure

npm run typecheck   # tsc --noEmit
npm run lint        # ESLint (typescript-eslint, react-hooks, jsx-a11y), zero warnings allowed
npm run format:check # Prettier; `npm run format` fixes
npm run knip        # no unused files, dependencies or exports
npm test            # test:unit, then test:e2e
  npm run test:unit #   unit tests (jsdom) with coverage, about half a minute, no build needed
  npm run test:e2e  #   builds in test mode, then drives the real Electron app with Playwright,
                    #   and the landing page in Edge
npx vite build      # production build
```

**Coverage** is measured on unit tests (report in `coverage/index.html`). Thresholds in
`vitest.config.ts` ratchet: the run fails if coverage drops, and they're raised automatically when it
improves — commit the bumped numbers with your change.

**Before a release**, also run `npm run perf`: it builds the production app and fails if startup
JavaScript, cold start or idle memory exceed the budgets in [docs/performance.md](performance.md).

The tests don't touch your own copy of the app, which can stay open. [testing.md](testing.md) says what
they cover, how to run one file, and what to do when one fails for no clear reason.

A **pre-commit hook** (installed by `npm ci`) runs ESLint `--fix` and Prettier on staged files, so
formatting and lint issues are caught before they reach a commit. Bypass in an emergency with
`git commit --no-verify`. For `git blame`, run once:
`git config blame.ignoreRevsFile .git-blame-ignore-revs` to skip formatting-only commits.

## Scripts

| Command                    | Description                                                                                        |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| `npm run dev`              | Run the app in development with hot reload                                                         |
| `npm run check`            | Typecheck, lint, format check, knip, all tests and production build — run before every push        |
| `npm run typecheck`        | TypeScript type check                                                                              |
| `npm run lint`             | ESLint with zero warnings allowed                                                                  |
| `npm run format`           | Format everything with Prettier (`format:check` only checks)                                       |
| `npm run knip`             | Find unused files, dependencies and exports                                                        |
| `npm test`                 | Unit tests, then e2e tests                                                                         |
| `npm run test:unit`        | Unit tests only (jsdom) — fast, no build                                                           |
| `npm run test:e2e`         | Build in test mode, then e2e tests against the real Electron app                                   |
| `npm run build`            | Typecheck, build and package for Windows                                                           |
| `npm run dist`             | Same as `build`, never publishes                                                                   |
| `npm run demo`             | Build the app and open it on [sample data](../README.md#try-it-with-sample-data)                   |
| `npm run screenshots`      | Retake the README's screenshots in `docs/images/` from demo mode                                   |
| `npm run notification-art` | Redraw the notifications' pictures in `build/notifications/` after changing the climber or colours |
| `npm run site`             | Open the landing page (`site/`) in development                                                     |
| `npm run site:deploy`      | Put the landing page live on GitHub Pages, from a clean `main` ([docs](releasing.md))              |
| `npm run preview`          | Preview the renderer build in a browser                                                            |
| `npm run release:version`  | Bump version, update CHANGELOG.md and tag from Conventional Commits                                |
| `npm run release`          | Cut a release: checks, version bump, build, tag and GitHub Release ([docs](releasing.md))          |

## Project structure

```
electron/
  main/               # window, tray, notifications, updates, security policy, logging
    database/         # SQLite connection, migrations, repositories, export, import, backups
  ipc/contract.ts     # every call between the processes, as types
  preload/index.ts    # window.electronAPI, built from the contract
src/
  components/         # React views: timer, layout, history, challenges, settings
  features/           # logic without a user interface
    timer/            # the timer engine (engine/), its hooks and types
    stats/            # day summaries, streaks, lifetime totals
    climb/            # the mountain, the path up it and the sky
    updates/          # where updating stands
  services/           # data store (db.ts), domain services (domain/), notifications, sounds, logger
  theme/              # design tokens (tokens.ts) and the MUI theme generated from them
  __tests__/          # tests of whole views; the rest sit beside the code they test
site/                 # the landing page
scripts/              # releases, performance, screenshots, landing page deployment
build/                # icons, notification pictures, installer script
test/                 # end-to-end tests, and unit tests of the main process
```

[architecture.md](architecture.md) explains how these work together.
