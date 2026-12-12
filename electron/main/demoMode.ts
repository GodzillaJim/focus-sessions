import fs from 'node:fs';
import path from 'node:path';

/**
 * Demo mode: `--demo` opens the app on made-up history (database/demoData.ts)
 * in a folder of its own, for screenshots and for anyone looking the app over.
 * The person's own data is never opened, whatever FOCUS_USER_DATA_DIR says,
 * and their own copy can stay open beside it.
 */
export const isDemo = (argv: readonly string[]): boolean => argv.includes('--demo');

/** One fixed folder, so demos don't pile up and opening a second shows the first. */
export const demoFolder = (temp: string): string => path.join(temp, 'focus-sessions-demo');

/**
 * Clears what the last demo stored in `folder`. Only the app's own files:
 * Chromium already has some of the others open by now.
 */
export function startFresh(folder: string): void {
  for (const name of [
    'focus-sessions.db',
    'focus-sessions.db-wal',
    'focus-sessions.db-shm',
    'backups',
  ]) {
    fs.rmSync(path.join(folder, name), { recursive: true, force: true });
  }
}
