# IPC

How the renderer and the main process talk. The contract is
[`electron/ipc/contract.ts`](../electron/ipc/contract.ts): every channel, its arguments and its
result, as types. This page explains it and lists the channels; the contract has the exact types.
Why it works this way is in [ADR 3](adr/0003-typed-validated-ipc-contract.md).

## A call, step by step

```mermaid
sequenceDiagram
  participant R as Renderer
  participant P as Preload
  participant H as handle() in main
  participant W as Handler
  R->>P: window.electronAPI.db.sessions.save(session)
  P->>H: invoke db:sessions:save
  H->>H: Is the sender the app's own top-level page?
  H->>H: Do the arguments match the channel's schema?
  H->>W: the parsed arguments
  W-->>R: the result, or an error
```

- **The sender is checked first.** Another page or a frame inside the app gets an error.
- **Arguments are checked with zod** (`electron/main/ipcSchemas.ts`). Unknown fields are removed,
  sizes are limited, and a bad call is logged and refused before any handler sees it.
- **Errors reach the caller** as a rejected promise.
- **The renderer has no raw access.** The preload exposes named functions only, never `ipcRenderer`.

Outside Electron, `src/services/db.ts` stands in for the database channels with a store in memory.
Unit tests use it.

## Calls from the renderer

Each is a promise. The function is under `window.electronAPI`.

### App and window

| Channel                 | Function              | What it does                                                   |
| ----------------------- | --------------------- | -------------------------------------------------------------- |
| `window:setChrome`      | `setWindowChrome`     | Colours Windows' own buttons to match the app's theme          |
| `timer:status`          | `timerStatus`         | Reports the timer, for the tray, taskbar and window title      |
| `app:takeLaunchCommand` | `takeLaunchCommand`   | The jump-list command the app was opened with, once; then null |
| `session-notification`  | `sessionNotification` | Shows a Windows notification with up to three buttons          |
| `app:reportProblem`     | `reportProblem`       | Opens a new GitHub issue in the browser, and the log folder    |

### Updates

| Channel            | Function            | What it does                                                                      |
| ------------------ | ------------------- | --------------------------------------------------------------------------------- |
| `update:getStatus` | `updates.getStatus` | The version running, and where updating stands                                    |
| `update:check`     | `updates.check`     | Looks for a new version now                                                       |
| `update:install`   | `updates.install`   | Restarts into a downloaded update. False if none is ready or a session is running |

### Data

The main process shows the file dialogs, so the renderer never names a path.

| Channel              | Function             | What it does                                                               |
| -------------------- | -------------------- | -------------------------------------------------------------------------- |
| `data:export`        | `data.export`        | Saves everything to a JSON file the person picks                           |
| `data:import`        | `data.import`        | Replaces everything with an export, after a backup                         |
| `data:backupNow`     | `data.backupNow`     | Makes a backup                                                             |
| `data:listBackups`   | `data.listBackups`   | The backups there are, newest first                                        |
| `data:restoreBackup` | `data.restoreBackup` | Replaces everything with a backup, by name, after backing up what is there |

### Database

These sit under `window.electronAPI.db`. The app reaches them through the services in
`src/services/domain/`, not directly from views. The tables are in [data-model.md](data-model.md).

| Channel                   | Function               | What it does                                          |
| ------------------------- | ---------------------- | ----------------------------------------------------- |
| `db:sessions:save`        | `sessions.save`        | Adds or replaces a session                            |
| `db:sessions:getByDate`   | `sessions.getByDate`   | A day's sessions, oldest first                        |
| `db:sessions:getHistory`  | `sessions.getHistory`  | All sessions, newest first, with an optional limit \* |
| `db:sessions:delete`      | `sessions.delete`      | Deletes a session \*                                  |
| `db:plans:save`           | `plans.save`           | Adds or replaces a plan and its segments              |
| `db:plans:get`            | `plans.get`            | One plan, or null \*                                  |
| `db:plans:getByDate`      | `plans.getByDate`      | Plans made on a day                                   |
| `db:plans:getByDateRange` | `plans.getByDateRange` | Plans made between two days, both included            |
| `db:plans:update`         | `plans.update`         | Changes some fields of a plan \*                      |
| `db:history:save`         | `history.save`         | Saves a day's summary                                 |
| `db:history:getByDate`    | `history.getByDate`    | A day's summary, or null                              |
| `db:history:getByRange`   | `history.getByRange`   | Summaries between two days, both included             |
| `db:history:getAllDates`  | `history.getAllDates`  | The days that have a summary, newest first            |
| `db:history:clearToday`   | `history.clearToday`   | Deletes a day's summary and sessions \*               |
| `db:history:resetAll`     | `history.resetAll`     | Deletes every summary and session \*                  |
| `db:challenges:getAll`    | `challenges.getAll`    | All challenges, newest first                          |
| `db:challenges:getById`   | `challenges.getById`   | One challenge, or null                                |
| `db:challenges:save`      | `challenges.save`      | Adds or replaces a challenge and its days             |
| `db:challenges:delete`    | `challenges.delete`    | Deletes a challenge and its days                      |
| `db:toolRuns:save`        | `toolRuns.save`        | Adds or replaces a run of the Timer or Stopwatch      |
| `db:toolRuns:list`        | `toolRuns.list`        | One tool's runs, last to end first                    |
| `db:kv:get`               | `kv.get`               | The `app_state` or `lifetime_stats` document, or null |
| `db:kv:set`               | `kv.set`               | Saves one of them                                     |
| `db:snapshot:save`        | `snapshot.save`        | Saves the running plan for crash recovery             |
| `db:snapshot:load`        | `snapshot.load`        | That plan and when it was saved, or null              |
| `db:snapshot:clear`       | `snapshot.clear`       | Forgets it                                            |

\* Nothing in the app calls these today.

## Messages without an answer

`log:write` (`log`) sends a line to the log file. The sender, level and size are checked, and
anything invalid is dropped.

## Events to the renderer

Each has a function that takes a callback and returns another that stops listening.

| Event                                     | Function                                  | When                                                                                             |
| ----------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `timer-command`                           | `onTimerCommand`                          | A control outside the window was used: tray, taskbar, jump list, notification or global shortcut |
| `update-status`                           | `updates.onStatus`                        | Updating moved on                                                                                |
| `system-suspend`                          | `onSystemSuspend`                         | The computer is going to sleep. It may arrive only after waking, so it carries the time          |
| `tray-open-settings`, `tray-open-history` | `onTrayOpenSettings`, `onTrayOpenHistory` | That item was chosen in the tray menu                                                            |

## Adding a channel

1. Add it to `InvokeChannels` and `ElectronAPI` in `electron/ipc/contract.ts`.
2. Add its schema to `electron/main/ipcSchemas.ts`.
3. Expose it in `electron/preload/index.ts`.
4. Register it in the main process with `handle()`, never with `ipcMain.handle`.
5. For a database channel, add it to the in-memory store in `src/services/db.ts`.
6. Test the schema in `test/ipcSchemas.test.ts`, and add the channel to this page.

The compiler catches a missing schema, preload function or store method, and `test/docs.test.ts` a
channel missing from this page. Nothing catches a channel that was never registered with `handle()`
except calling it.
