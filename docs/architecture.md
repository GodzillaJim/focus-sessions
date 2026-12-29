# Architecture

How Focus Sessions is put together, and where to look for what. The reasons behind the main choices
are in the [decision records](adr/README.md).

## The two processes

Focus Sessions is an Electron app: a **main process** that owns the window, the database and
everything Windows shows, and a **renderer** that draws the interface and runs the timer. The
renderer is sandboxed and has no file, network or database access of its own. A small **preload**
script gives it a fixed list of named functions, `window.electronAPI`, and nothing else.

```mermaid
flowchart LR
  subgraph renderer["Renderer (sandboxed)"]
    direction TB
    views["Views<br/>src/components"]
    engine["Timer engine<br/>src/features/timer/engine"]
    services["Services<br/>src/services"]
    views -- "events" --> engine
    engine -- "state" --> views
    engine -- "effects as data" --> services
    views --> services
  end
  preload["Preload<br/>window.electronAPI"]
  subgraph main["Main process"]
    direction TB
    ipc["IPC handlers<br/>sender check, zod schemas"]
    repos["Repositories<br/>electron/main/database"]
    shell["Tray, taskbar, jump list,<br/>notifications, updates"]
    db[("SQLite")]
    ipc --> repos --> db
    ipc --> shell
  end
  services -- "calls" --> preload -- "typed contract" --> ipc
  shell -- "commands" --> preload
```

The calls between them are described in [ipc.md](ipc.md), and what is stored in
[data-model.md](data-model.md).

## Where things live

| Folder                     | What it holds                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| `electron/ipc/contract.ts` | Every call between the processes, as types. Both sides are compiled against it              |
| `electron/preload/`        | Builds `window.electronAPI` from the contract                                               |
| `electron/main/`           | App lifecycle, window, tray, notifications, updates, security policy, logging               |
| `electron/main/database/`  | Connection, migrations, repositories, export, import and backups                            |
| `src/features/`            | Logic without a user interface: the timer engine, statistics, the climb's geometry          |
| `src/services/`            | What the interface talks to: the data store, domain services, notifications, sounds, logger |
| `src/components/`          | React views, by area: `timer`, `layout`, `history`, `challenges`, `settings`                |
| `src/theme/`               | Design tokens, and the MUI theme generated from them                                        |
| `site/`                    | The landing page. It reuses the planner and the climb from `src/`                           |

## The timer

The focus timer is a pure function in `src/features/timer/engine/focusMachine.ts`
([ADR 4](adr/0004-timer-as-a-pure-state-machine.md)):

```ts
transition(state, event, deps) → { state, effects }
```

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> running: START, START_BREAK, RESUME_PLAN
  running --> paused: PAUSE, SUSPEND, or a long gap between ticks
  paused --> running: RESUME or SKIP
  running --> running: a segment ends or SKIP, more to come
  running --> paused: a segment ends, and the next waits for the user
  running --> complete: the last segment ends
  paused --> idle: STOP
  running --> idle: STOP
  complete --> idle: RESET
```

- **It never reads the clock.** Every event carries the time, so a test can play a whole day, a
  sleeping computer or a clock change in a few lines.
- **It never saves or notifies.** It returns _effects_ such as `savePlan`, `recordSession` and
  `notify`, as plain data. `runFocusEffect` in `hooks/useFocusTimer.ts` carries them out.
- **Events that make no sense are ignored.** Skipping the last segment, or pausing twice, returns the
  same state.
- **There is one instance.** `FocusTimerProvider` sits above every layout, so changing layout or
  opening History never touches a running session.

While running, the hook sends a `TICK` every 250 ms. Time is counted as active milliseconds between
clock readings, not as a number of ticks, so a late tick loses nothing.

The plain countdown and stopwatch are smaller machines of the same shape (`countdown.ts`,
`stopwatch.ts`).

## What happens when a block ends

1. A `TICK` finds that the current segment's time is up. `transition` returns the next state and its
   effects.
2. React draws the new state. The effects run beside it, and nothing waits for them.
3. `recordSession` saves the block through `services.sessions`, which then rebuilds that day's
   summary.
4. `savePlan` and `savePlanSnapshot` store the plan and the crash-recovery copy.
5. `notify` shows a Windows notification. Its buttons come back as a `timer-command` event.
6. `FocusTimerProvider` reports the new status to the main process, which updates the tray, the
   taskbar and the window title.

## Controls outside the window

The tray, the taskbar buttons, the jump list, notification buttons and the global shortcut all send
the same few commands (`src/features/timer/commands.ts`). The main process doesn't decide what they
mean: it passes them to the renderer, where `runTimerCommand` does. The main process only knows the
last status the renderer reported.

## Starting up

`electron/main/index.ts`, in order:

1. Choose the data folder: the normal one, a throwaway one for tests (`FOCUS_USER_DATA_DIR`), or the
   demo's (`--demo`).
2. Take the single-instance lock. A second launch hands over to the first and quits.
3. Open the database, back it up if its schema is about to change, and migrate it.
4. Register the `app://` protocol, the Content Security Policy and the permission rules.
5. Create the window, the tray and the shortcuts, then the jump list.
6. Start the updater, in the installed app only.

In the renderer, only the Zen layout is in the first bundle. The other layouts, History and Settings
load when first opened, which keeps start-up inside its [budget](performance.md).

## When things go wrong

| What happens                        | What the app does                                                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| The app or computer stops mid-block | The plan is saved every 5 seconds while running. The next launch offers to resume it                                      |
| The renderer crashes                | It reloads by itself, up to 3 times a minute, then asks (`crashRecovery.ts`)                                              |
| The computer sleeps                 | The session pauses as of the moment it went to sleep. A gap of over 30 seconds between ticks counts as sleep too          |
| The clock is set back               | The running block shifts with it, so the countdown neither stalls nor repeats                                             |
| A migration fails                   | It is rolled back and logged. The database stays at the version it had, with a copy in `backups`                          |
| A save fails                        | It is logged and the timer carries on. Logs from both processes go to `logs\main.log` ([where](development.md#your-data)) |

## Security

The renderer is treated as untrusted: every call is checked for who sent it and what it contains.
[security.md](security.md) has the threat model, the checklist and the accepted risks.
