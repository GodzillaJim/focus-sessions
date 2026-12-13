import type { ToolRun } from '@/features/timer/types';
import type { FocusDb } from '../db';
import { createLogger } from '@/services/logger';

const log = createLogger('toolRuns');

/** Shorter than this is a slip of the hand, not a run. */
const SHORTEST_MS = 1000;

/** The history of the timer and stopwatch tools. */
export function createToolRunService(db: FocusDb) {
  const listeners = new Set<() => void>();

  return {
    /** Calls `listener` after a run is saved; returns an unsubscribe. */
    onChange(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Saves a run, replacing the one with its id. */
    async add(run: ToolRun): Promise<void> {
      if (run.elapsedMs < SHORTEST_MS) return;
      try {
        await db.toolRuns.save(run);
        listeners.forEach((listener) => listener());
      } catch (error) {
        log.error('Failed to save a run:', error);
      }
    },

    /** The last to end first. */
    async list(tool: ToolRun['tool']): Promise<ToolRun[]> {
      try {
        return await db.toolRuns.list(tool);
      } catch (error) {
        log.error('Failed to load runs:', error);
        return [];
      }
    },
  };
}
