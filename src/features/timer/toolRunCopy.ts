/** How the timer's and stopwatch's earlier runs are told. Pure, so the wording is tested directly. */
import { daysBetween, localDate } from '@/lib/dates';
import { formatClock } from './engine/format';
import { formatTime, type AppSettings, type ToolRun } from './types';

const minutes = (ms: number) => `${Math.round(ms / 60_000)} min`;
const clock = (ms: number) => formatClock(Math.floor(ms / 1000));

/** "Today", "Yesterday", or "Thursday, December 3". */
export function runDay(at: number, now: number): string {
  const daysAgo = daysBetween(localDate(at), localDate(now));
  if (daysAgo === 0) return 'Today';
  if (daysAgo === 1) return 'Yesterday';
  return new Date(at).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

/** "10 min timer ended at 3:42 PM", with the day unless it was today. */
export function lastRunText(
  run: ToolRun,
  now: number,
  timeFormat: AppSettings['timeFormat'],
): string {
  const daysAgo = daysBetween(localDate(run.endedAt), localDate(now));
  const date = new Date(run.endedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  const day = daysAgo === 0 ? '' : daysAgo === 1 ? 'yesterday ' : `on ${date} `;
  const when = `${day}at ${formatTime(new Date(run.endedAt), timeFormat)}`;

  if (run.plannedMs === null) return `Last stopped ${when}, on ${clock(run.elapsedMs)}`;
  const ranOut = run.elapsedMs >= run.plannedMs;
  return `${minutes(run.plannedMs)} timer ${ranOut ? 'ended' : 'stopped early'} ${when}`;
}

/** "10 min", "04:10 of 10 min", or "12:34, 3 laps". */
export function runLength({ plannedMs, elapsedMs, laps }: ToolRun): string {
  if (plannedMs !== null) {
    return elapsedMs >= plannedMs
      ? minutes(plannedMs)
      : `${clock(elapsedMs)} of ${minutes(plannedMs)}`;
  }
  return laps === 0
    ? clock(elapsedMs)
    : `${clock(elapsedMs)}, ${laps} ${laps === 1 ? 'lap' : 'laps'}`;
}
