# Development

How to build, check and change Focus Sessions.

## Build from source

**Prerequisites:** Windows 10 or later, Node.js 22 (see `.nvmrc`) and npm.

```bash
git clone https://github.com/GodzillaJim/focus-sessions.git
cd focus-sessions
npm ci          # installs locked dependencies and rebuilds better-sqlite3 for Electron
npm run dev     # starts Vite and launches the app with hot reload
```

Your data lives in a `focus-sessions.db` SQLite file in the app's folder under `%APPDATA%`. Before a schema upgrade, the app saves a copy to `backups\` in the same folder (the last 10 are kept). Updates keep your data, and uninstalling asks whether to keep or delete it.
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
  npm run test:unit #   unit tests (jsdom) with coverage, a few seconds, no build needed
  npm run test:e2e  #   builds in test mode, then drives the real Electron app with Playwright,
                    #   and the landing page in Edge
npx vite build      # production build
```

**Coverage** is measured on unit tests (report in `coverage/index.html`). Thresholds in
`vitest.config.ts` ratchet: the run fails if coverage drops, and they're raised automatically when it
improves — commit the bumped numbers with your change.

The first unit run after installing or upgrading dependencies can fail with an "outdated
optimized dependency" error while Vitest re-bundles React/MUI; just run it again.

**Before a release**, also run `npm run perf`: it builds the production app and fails if startup
JavaScript, cold start or idle memory exceed the budgets in [docs/performance.md](performance.md).

The e2e suite launches the real Electron app against a throwaway profile in your temp directory; it
never touches your own Focus Sessions data, and works while the app is open. Test runs take no focus,
show no Windows notifications and play no sound (`NODE_ENV=test`), so they don't interrupt a session
you have running. A full-screen game can still lose focus for a moment as their windows open.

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
  main/
    index.ts          # app lifecycle, window, tray, global shortcuts
    sessionControls.ts, glyphs.ts  # tray menu, taskbar progress and buttons, jump list
    ipc.ts            # typed, schema-validated ipcMain.handle (ipcSchemas.ts: zod schemas)
    security.ts, csp.ts, logger.ts
    demoMode.ts       # --demo: sample data (database/demoData.ts) in a folder of its own
    database/         # SQLite connection, migrations, repositories, IPC handlers, retention
  ipc/contract.ts     # IPC contract: every channel's arguments and result, and window.electronAPI
  preload/index.ts    # contextBridge API built from the contract (sandboxed)
src/
  components/
    timer/            # focus timer, countdown, stopwatch, recovery banner
    layout/           # Dashboard and Command Center layouts, sidebar, stats panel
    history/          # history view: timeline, heatmap, trends
    challenges/       # challenges view, calendar, create dialog
    settings/         # settings dialog
  features/timer/     # timer engine (pure state machines in engine/), React hooks, domain types
  features/stats/     # pure statistics: day summaries, streaks, lifetime stats
  theme/              # design tokens (tokens.ts) and the MUI theme generated from them
  services/domain/    # domain services (settings, sessions, plans, history, stats, challenges)
  services/           # data store (db.ts), notifications, sounds, crash-recovery snapshot
  __tests__/          # unit tests (Vitest + Testing Library)
test/                 # e2e tests (Playwright driving Electron) and main-process unit tests
```

## Contributing

1. Pick an issue from the [roadmap](../ROADMAP.md) (`priority:high` first within a milestone)
2. Branch from `main`, make the change, and add or update tests
3. Run `npm run check` — it must pass
4. Use [Conventional Commits](https://www.conventionalcommits.org) (`feat: …`, `fix: …`) — the
   `commit-msg` hook enforces it — and give the PR a conventional title (squash merges use it)
5. Open a PR that says `Closes #N` and ticks the matching box in `ROADMAP.md`
