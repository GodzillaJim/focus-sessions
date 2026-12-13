import type Database from 'better-sqlite3';
import type { ToolRun } from '../../../../src/features/timer/types';
import { retentionCutoff } from '../retention';

/** Adds a run, or replaces it: a stopwatch is saved again each time it stops. */
export function save(db: Database.Database, run: ToolRun): void {
  db.prepare(
    `INSERT OR REPLACE INTO tool_runs (id, tool, started_at, ended_at, planned_ms, elapsed_ms, laps)
     VALUES (@id, @tool, @startedAt, @endedAt, @plannedMs, @elapsedMs, @laps)`,
  ).run(run);
  db.prepare('DELETE FROM tool_runs WHERE ended_at < ?').run(retentionCutoff().timestamp);
}

/** One tool's runs, the last to end first. */
export function list(db: Database.Database, tool: ToolRun['tool']): ToolRun[] {
  return db
    .prepare(
      `SELECT id, tool, started_at AS startedAt, ended_at AS endedAt, planned_ms AS plannedMs,
        elapsed_ms AS elapsedMs, laps
       FROM tool_runs WHERE tool = ? ORDER BY ended_at DESC`,
    )
    .all(tool) as ToolRun[];
}
