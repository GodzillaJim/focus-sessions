# Testing

What is tested, how, and how to run it. There is no hosted CI
([ADR 8](adr/0008-local-checks-instead-of-hosted-ci.md)): these tests run on your computer, as part
of `npm run check`.

## Running the tests

```bash
npm run test:unit                                             # unit tests, with coverage
npm run test:e2e                                              # builds, then drives the real app
npx vitest --project unit src/features/timer                  # one folder, again on each change
npx vitest run --project unit -t "settings"                   # tests whose name matches
npx vite build --mode=test && npx vitest run --project e2e test/layouts.spec.ts   # one e2e file
```

The unit tests take about half a minute, or over a minute when Windows puts them on a processor's
slower cores. The end-to-end tests need Windows with someone signed in, and Microsoft Edge for the
landing page.

**You can keep using your own copy of the app.** Each end-to-end run has a throwaway profile in the
temporary folder, takes no focus, shows no Windows notifications and plays no sound. A full-screen
game may still lose focus for a moment as the windows open.

## Which kind of test goes where

| What                                                 | Where                                            | How                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Timer engine, planner, statistics, climb             | `__tests__` folders beside the code in `src/`    | Plain function calls. Time is an argument, so nothing waits                              |
| Views and hooks                                      | `src/__tests__/`, `src/components/__tests__/`, … | Testing Library in jsdom, found by role and name, as a person or screen reader would     |
| Database, migrations, export and import              | `test/*.test.ts`                                 | Real SQLite, in memory or in a temporary folder. No mocks                                |
| Main-process logic: security, IPC schemas, updates … | `test/*.test.ts`                                 | Plain function calls. These modules avoid importing Electron, so that this works         |
| The whole app                                        | `test/*.spec.ts`                                 | Playwright starts the built Electron app                                                 |
| The landing page                                     | `test/site.spec.ts`                              | Playwright opens it in Edge                                                              |
| The documentation                                    | `test/docs.test.ts`                              | Links lead somewhere; [ipc.md](ipc.md) and [data-model.md](data-model.md) match the code |

`.test.ts` files are unit tests and `.spec.ts` files are end-to-end tests. `vitest.config.ts` tells
them apart by that name.

**Prefer a unit test.** Use an end-to-end test when the point is that the parts work together, such
as a session killed halfway and offered again on the next start (`crashRecovery.spec.ts`).

## What the end-to-end tests cover

- `e2e.spec.ts`: start-up, sandbox and security settings, the bridge's exact functions, saving to
  the database, notifications and the main flows.
- `layouts.spec.ts`: each layout runs a session, and switching between them keeps it running.
- `crashRecovery.spec.ts`: the app is killed in a session and resumes where it stopped.
- `toolHistory.spec.ts`: a timer that ended unnoticed says when, also after a restart.
- `demo.spec.ts`: demo mode never touches the person's own data.
- `a11y.spec.ts`: axe-core on every main screen, light and dark, and a session run by keyboard alone.
- `site.spec.ts`: downloads, the length picker, accessibility and the page without JavaScript.

## Writing a test

- **Say what should happen** in the name: "keeps a session without an end time".
- **Write it first and watch it fail**, so you know it can.
- **Fixing a bug? Start with a test that shows it.**
- **Pass the time in.** Engine events carry `now`. For code that depends on the time zone, use
  `useTimezone('America/Los_Angeles')` from `src/__tests__/timezone.ts`.
- **Changed the schema?** Add a fixture for the new version to `test/migrations.test.ts`
  ([how](data-model.md#changing-the-schema)).
- **Don't raise a time limit to make a test pass.** Find out what is slow.

## Coverage

Unit tests measure coverage, and `coverage/index.html` shows it line by line. The minimums in
`vitest.config.ts` only go up: the run fails if coverage drops, and raises them itself when it
improves. Commit the new numbers with your change, and never lower them by hand.

## Before a release

`npm run release` runs all of this and then two more checks ([releasing.md](releasing.md)):

- `npm run perf`: start-up code, cold start and memory stay within the [budgets](performance.md).
- `npm run smoke`: the packaged app starts, saves a session and loads its updater.

`npm run test:installer` tries installing, upgrading and uninstalling. It isn't part of a release,
so run it after changing the installer. It opens windows for a few minutes.

## What isn't tested automatically

- Real Windows notifications, the tray and the jump list on screen. Their contents are tested, not
  how Windows draws them.
- Screen readers. A full pass by a person is still to be done; [accessibility.md](accessibility.md)
  lists what was checked by hand and the known gaps.
- The landing page in browsers other than Edge.

## If a test fails for no clear reason

- **"Outdated optimized dependency"** on the first run after installing or upgrading packages: run it
  again.
- **An end-to-end test can't find something new:** the app is built before the tests. Run
  `npm run test:e2e`, which builds it, instead of Vitest alone.
