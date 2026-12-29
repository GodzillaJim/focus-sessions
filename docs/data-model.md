# Data model

Everything the app keeps is in one SQLite file, `focus-sessions.db`, in the app's folder under
`%APPDATA%`. Only the main process opens it ([ADR 2](adr/0002-sqlite-in-the-main-process.md)). One
small thing lives outside it: the renderer's `localStorage` remembers which interrupted session you
chose not to resume.

The connection uses write-ahead logging, `synchronous = FULL` and foreign keys
(`electron/main/database/connection.ts`).

```mermaid
erDiagram
  session_plans ||--|{ plan_segments : "is made of"
  challenges ||--|{ challenge_days : "has"
  daily_history }o..o{ session_plans : "lists ids of"
  daily_history |o..o{ sessions : "summarises a day of"
```

Solid lines are foreign keys that delete with their parent. Dotted lines are links by value only.

## Conventions

- **Days are local.** A column holding a day is `YYYY-MM-DD` in the computer's time zone, taken from
  when the session _started_. A session that runs past midnight belongs to the day it began.
- **Times come in two forms:** ISO 8601 text in UTC, or milliseconds since 1970. The tables below say
  which.
- **Lengths are in seconds**, except `paused_time` and the columns of `tool_runs`, which are in
  milliseconds.
- **Fixed sets of values**, such as a status, are enforced by `CHECK` constraints.

## Tables

### `sessions`

One row per finished focus block or break. History is built from these.

| Column                                | Type | Meaning                                                            |
| ------------------------------------- | ---- | ------------------------------------------------------------------ |
| `id`                                  | text | Key: the start time and the segment's position in its plan         |
| `type`                                | text | `focus`, `shortBreak` or `longBreak`                               |
| `session_number`                      | int  | Position in its plan, from 1                                       |
| `planned_duration`, `actual_duration` | int  | Seconds planned, and seconds active (pauses don't count)           |
| `start_time`, `end_time`              | text | ISO, UTC                                                           |
| `paused_time`                         | int  | Milliseconds paused                                                |
| `completion_status`                   | text | `completed`, `interrupted` (stopped early) or `skipped`            |
| `remaining_time`                      | int  | Seconds left when it ended                                         |
| `plan_id`                             | text | Unused: always null                                                |
| `created_date`                        | text | The local day it started on. Lookups and retention use this column |

### `session_plans`

One row per session started: what was planned, and how far it got.

| Column                                    | Type | Meaning                                               |
| ----------------------------------------- | ---- | ----------------------------------------------------- |
| `id`                                      | text | Key, a UUID                                           |
| `created_at`                              | int  | Milliseconds                                          |
| `status`                                  | text | `active`, `completed`, `interrupted` or `abandoned`   |
| `current_segment_index`                   | int  | The segment it is on, from 0                          |
| `settings`                                | text | JSON: the focus and break lengths it was planned with |
| `expected_end_time`, `actual_end_time`    | int  | Milliseconds. The second is null until it ends        |
| `interrupted_at`                          | int  | Milliseconds, when a crash or shutdown cut it short   |
| `total_planned_duration`, `total_elapsed` | int  | Seconds                                               |
| `last_updated`                            | int  | Milliseconds                                          |

`interrupted` means something else ended it, such as a crash, and the app offers to resume it.
`abandoned` means the person stopped it; it can still be resumed from History.

### `plan_segments`

The focus blocks and breaks of a plan, in order. Saving a plan replaces all of them.

| Column                                     | Type | Meaning                                                           |
| ------------------------------------------ | ---- | ----------------------------------------------------------------- |
| `id`                                       | text | Key, a UUID                                                       |
| `plan_id`                                  | text | The plan. Deleting the plan deletes its segments                  |
| `idx`                                      | int  | Position, from 0                                                  |
| `type`                                     | text | As in `sessions`                                                  |
| `planned_duration`, `actual_duration`      | int  | Seconds. The second is null until it ends                         |
| `expected_start_time`, `expected_end_time` | int  | Milliseconds, as planned                                          |
| `actual_start_time`, `actual_end_time`     | int  | Milliseconds, null until they happen                              |
| `status`                                   | text | `pending`, `in_progress`, `completed`, `skipped` or `interrupted` |
| `paused_time`                              | int  | Milliseconds paused                                               |
| `elapsed_at_last_update`                   | int  | Seconds done at the last save, so a crash loses almost nothing    |

### `daily_history`

One summary per day, rebuilt from that day's sessions and plans whenever a session is saved. It is a
cache: the calculation is `summarizeDay` in `src/features/stats/stats.ts`.

| Column                                                           | Type | Meaning                                     |
| ---------------------------------------------------------------- | ---- | ------------------------------------------- |
| `date`                                                           | text | Key, the local day                          |
| `total_focus_time`, `total_break_time`                           | int  | Seconds                                     |
| `completed_sessions`, `interrupted_sessions`, `skipped_sessions` | int  | Counts, breaks included                     |
| `average_session_length`                                         | real | Seconds                                     |
| `longest_streak`                                                 | int  | Most focus blocks completed in a row        |
| `created_at`, `updated_at`                                       | text | ISO, UTC                                    |
| `day_start_time`, `day_end_time`                                 | int  | Milliseconds: first start and last end      |
| `session_plan_ids`                                               | text | JSON list of that day's plans               |
| `total_planned_time`, `total_actual_time`                        | int  | Seconds, over that day's plans              |
| `completion_rate`                                                | real | Share of planned segments completed, 0 to 1 |

### `challenges`

A goal kept daily for a set number of days.

| Column                             | Type | Meaning                                     |
| ---------------------------------- | ---- | ------------------------------------------- |
| `id`                               | text | Key                                         |
| `name`, `description`              | text | As typed. The description may be null       |
| `start_date`, `end_date`           | text | Local days                                  |
| `duration_days`                    | int  | Length in days                              |
| `status`                           | text | `active`, `completed`, `failed` or `paused` |
| `created_at`, `updated_at`         | text | ISO, UTC                                    |
| `completed_days`, `failed_days`    | int  | Counts                                      |
| `current_streak`, `longest_streak` | int  | Days in a row                               |

### `challenge_days`

One row per day of a challenge, keyed by challenge and date. Saving a challenge replaces all of them.

| Column         | Type | Meaning                                       |
| -------------- | ---- | --------------------------------------------- |
| `challenge_id` | text | The challenge. Deleting it deletes its days   |
| `date`         | text | Local day                                     |
| `status`       | text | `pending`, `completed`, `failed` or `skipped` |
| `note`         | text | Optional                                      |
| `marked_at`    | text | ISO, UTC, null until marked                   |

### `tool_runs`

One row per run of the plain Timer or Stopwatch.

| Column                   | Type | Meaning                                   |
| ------------------------ | ---- | ----------------------------------------- |
| `id`                     | text | Key                                       |
| `tool`                   | text | `timer` or `stopwatch`                    |
| `started_at`, `ended_at` | int  | Milliseconds                              |
| `planned_ms`             | int  | The length set on a timer; null otherwise |
| `elapsed_ms`             | int  | Milliseconds active                       |
| `laps`                   | int  | Laps taken with the stopwatch             |

### `kv_store`

Whole documents, stored as JSON.

| Column       | Type | Meaning      |
| ------------ | ---- | ------------ |
| `key`        | text | Key          |
| `value`      | text | JSON         |
| `updated_at` | int  | Milliseconds |

| Document           | Holds                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| `app_state`        | Settings, and whether the welcome was shown. `migrateSettings` brings old settings up to date when read |
| `lifetime_stats`   | Totals over the history kept, recalculated from it. A cache                                             |
| `migration_status` | That the JSON files of versions before SQLite were imported                                             |

### `active_snapshot`

The running plan, for crash recovery. It holds one row at most. It is rewritten every 5 seconds
while a session runs, and removed when the session ends.

| Column         | Type | Meaning              |
| -------------- | ---- | -------------------- |
| `id`           | int  | Always 1             |
| `plan`         | text | JSON, the whole plan |
| `last_updated` | int  | Milliseconds         |

### `feedback`

Left from a feature that was removed ([ADR 7](adr/0007-keep-challenges-replace-feedback.md)).
Nothing reads or writes it, but exports and backups still carry its old rows.

Columns: `id`, `type`, `title`, `description`, `severity`, `category`, `timestamp`, `status`,
`user_agent`, `app_version`, `session_context`.

### `schema_version`

One row per migration applied. The highest `version` is the database's version.

Columns: `version`, `applied_at`, `description`.

## How long data is kept

Sessions, plans, daily summaries and timer runs are kept for **90 days** (`retention.ts`). Each time
one is saved, older rows in the same table are deleted. There is no separate clean-up, so nothing is
deleted while the app isn't used.

Challenges and settings are kept until the person removes them. Lifetime totals only cover the
history that is kept.

## Changing the schema

Migrations are numbered files in `electron/main/database/migrations/`, listed in
`migrationRunner.ts`. At start-up the app runs the ones a database hasn't had yet.

- An existing database is **copied first**, to `backups\` in the same folder.
- Each migration is **one transaction**. If it fails, the database stays at the version before it.
- A database from a **newer version** of the app is left as it is, and the log says so.

To add one:

1. Add `NNN_what_it_does.ts` with an `up(db)`, and append it to `MIGRATIONS`.
2. Add a fixture for the new version to `test/migrations.test.ts`. The test fails without it, and it
   checks the upgrade from every released version with real rows.
3. Describe the change on this page. `test/docs.test.ts` fails if a table or column is missing.
4. If you added a table of user data, add it to `DATA_TABLES` in `dataTransfer.ts`, so exports and
   restores include it.

Never edit a migration that has been released, and don't use the app's own repositories inside one:
they change later, and an old database must always upgrade the same way.

## Backups, export and import

The `backups` folder keeps the 10 newest copies, whatever made them:

| Name contains | Made                                             |
| ------------- | ------------------------------------------------ |
| `v1`, `v2`, … | before a schema change, named by the old version |
| `manual`      | by _Settings → Data_                             |
| `pre-import`  | before an import replaces the data               |
| `pre-restore` | before a restore replaces the data               |

An **export** is a JSON file with every table of user data, row for row, and its schema version.
Imports and restores first load the file into a scratch database, upgrade it and let every constraint
check it. Only then do they replace the live data, in one transaction. A file that fails any step
changes nothing.
