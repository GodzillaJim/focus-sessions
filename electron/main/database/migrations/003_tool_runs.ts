import type Database from 'better-sqlite3';

/** Runs of the timer and stopwatch tools, so they say when they ended (#159). */
export function up(db: Database.Database): void {
  db.exec(`
    CREATE TABLE tool_runs (
      id TEXT PRIMARY KEY NOT NULL,
      tool TEXT NOT NULL CHECK(tool IN ('timer','stopwatch')),
      started_at INTEGER NOT NULL,
      ended_at INTEGER NOT NULL,
      planned_ms INTEGER,
      elapsed_ms INTEGER NOT NULL,
      laps INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX idx_tool_runs_tool_ended ON tool_runs(tool, ended_at);
  `);
}
