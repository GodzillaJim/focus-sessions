# Focus Sessions

**A calm focus timer for Windows.** Say how long you want to work. Focus Sessions plans the focus and
breaks, keeps time from the tray while you work, and shows you afterwards when you focus best.
**[See it on its website](https://godzillajim.github.io/focus-sessions/).**

[![Latest release](https://img.shields.io/github/v/release/GodzillaJim/focus-sessions?label=release&color=b5532f)](https://github.com/GodzillaJim/focus-sessions/releases/latest)
![Windows 10 and 11](https://img.shields.io/badge/Windows-10%20%7C%2011-6b635a)
[![Unit test coverage](https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2FGodzillaJim%2Ffocus-sessions%2Fmain%2Fvitest.config.ts&search=lines%3A%20%28%5B%5Cd.%5D%2B%29&replace=%241%25&label=unit%20coverage&color=5f7d5a)](docs/development.md#checks)
[![MIT license](https://img.shields.io/github/license/GodzillaJim/focus-sessions?color=6b635a)](LICENSE)

![The Dashboard during a session: the timer over a mountain at night, with today's focus and challenges beside it](docs/images/dashboard-dark.png)

## Install

**[Download the latest release](https://github.com/GodzillaJim/focus-sessions/releases/latest)** and run
`FocusSessions-Setup-<version>.exe`. It needs Windows 10 or later and keeps itself up to date.
Windows warns about it the first time: [here is why, and what to do](#why-windows-warns-about-it).

## What it does

- **Plans the session for you.** Two hours becomes focus blocks and breaks that run back to back.
  Pause, skip or stop from the app, the tray, the taskbar or a notification.
- **Turns it into a climb.** Focus gains height, breaks are camps, and the light changes on the way
  to the summit. A longer session is a bigger mountain.
- **Survives real life.** It pauses when the computer sleeps and offers to resume after a crash.
- **Tells you how it went, kindly.** A sentence about today, a 12-week map and your 30-day rhythm.
  No scores, no badges.
- **Remembers the small things.** The plain timer and stopwatch keep a history too, so a timer that
  ended while you were away still says when.
- **Keeps your data yours.** Everything stays on your computer: no account, no tracking.
  The app only goes online to check for updates.

| Zen layout, light                                                                               | History                                                                                                              |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| ![The Zen layout: the timer over a climb towards a summit at sunset](docs/images/zen-light.png) | ![History: today in a sentence, a 12-week map, today's timeline and the last 30 days](docs/images/history-light.png) |

_Screenshots show made-up data, from [demo mode](#try-it-with-sample-data)._ The
[feature list](docs/features.md) has the rest: three layouts, challenges, backups, shortcuts.

## How it's built

Electron 45, React 19, strict TypeScript, MUI 9, Vite 8 and SQLite.

```mermaid
flowchart LR
  subgraph renderer["Renderer, sandboxed"]
    direction TB
    views["React views"] <-- "events, state" --> engine["Timer engine<br/>(pure state machine)"]
    engine -- "effects as data" --> services["Services"]
  end
  subgraph main["Main process"]
    direction TB
    ipc["IPC handlers<br/>(sender check, schemas)"] --> repos["Repositories, migrations"]
    ipc --> shell["Tray, taskbar, notifications"]
    repos --> db[("SQLite")]
  end
  renderer -- "typed contract" --> main
```

- **The timer is a pure function.** [`transition(state, event)`](src/features/timer/engine/focusMachine.ts)
  returns the next state and its side effects as data. Sleep, clock changes and crashes are
  ordinary test cases, and every layout drives the same instance.
  ([ADR 4](docs/adr/0004-timer-as-a-pure-state-machine.md))
- **The renderer isn't trusted.** It is sandboxed under a strict CSP. Every call goes through
  [one typed contract](electron/ipc/contract.ts), and the main process checks who sent it and
  validates it before touching the database. ([Security review](docs/security.md))
- **Your data survives upgrades.** The database is copied before each schema change, every change
  is a transaction, and each released schema has a test that upgrades it.
  ([migrations](electron/main/database/migrationRunner.ts))
- **Tested like it matters.** Over 500 unit tests, and end-to-end tests that drive the real app,
  including a crash mid-session. Coverage can only go up.
- **Accessible.** WCAG 2.1 AA is the target, checked by axe-core on every main screen in light and
  dark, with keyboard-only runs. Known gaps are [written down](docs/accessibility.md).
- **On a budget.** A release must stay under fixed limits for startup code, cold start and memory:
  about 150 KB and 0.8 s at the last baseline. ([Budgets](docs/performance.md))

One command, `npm run check`, runs the types, lint, unused code, tests and build before every merge.

To go deeper:

- [Architecture](docs/architecture.md): the parts, and what happens when a block ends
- [Data model](docs/data-model.md): the tables, how long data is kept, and how the schema changes
- [IPC](docs/ipc.md): every call between the renderer and the main process
- [Testing](docs/testing.md): what is tested, how, and what isn't
- [Decision records](docs/adr/README.md): the main choices, and what they cost

## Try it with sample data

Demo mode opens the app on twelve weeks of made-up sessions and a few challenges. It has a temporary
folder of its own and starts over each time, so it never touches your data, and your own copy can
stay open.

```powershell
npm run demo                                                        # from source
& "$env:LOCALAPPDATA\Programs\Focus Sessions\Focus Sessions.exe" --demo   # installed, 0.4.0 or later
```

Versions up to 0.3.1 don't know `--demo` and open your own data. A demo has no updates, global
shortcuts or Windows notifications: those stay with your own copy. Closing its window quits it.

## Work on it

```bash
git clone https://github.com/GodzillaJim/focus-sessions.git
cd focus-sessions
npm ci
npm run dev     # needs Windows 10 or later and Node.js 22
```

[CONTRIBUTING.md](CONTRIBUTING.md) says how to propose a change, and
[docs/development.md](docs/development.md) covers the checks, scripts and project structure. The
[roadmap](ROADMAP.md) shows what is done and what is left before 1.0. To report a security problem,
see [SECURITY.md](SECURITY.md).

## Why Windows warns about it

The app isn't code-signed, because certificates cost money and this is a free project
([the decision](docs/adr/0009-stay-unsigned-for-now.md)). Windows can't tell who published it, so:

- **"Windows protected your PC"** can appear the first time you run it. Choose _More info_, then
  _Run anyway_.
- **Your browser** may hold the download back as uncommon. Choose to keep the file.
- **Smart App Control**, on some Windows 11 PCs, blocks unsigned apps and
  [can't make an exception for one app](https://support.microsoft.com/en-us/windows/smart-app-control-frequently-asked-questions-285ea03d-fa88-4d56-882e-6698afdb7003).
  Focus Sessions may not run on those PCs. Turning Smart App Control off would lower the protection
  for everything else too, so it isn't worth it for this app alone.

Only run a copy that came from this repository's releases. To check that yours matches, compare its
SHA-256 with the one GitHub shows beside the file on the release page:

```powershell
Get-FileHash .\FocusSessions-Setup-<version>.exe
```

## License

[MIT](LICENSE)
