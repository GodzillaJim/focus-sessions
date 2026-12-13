/** The stopwatch tool as a pure state machine: TOGGLE starts/pauses, LAP records, RESET clears. */
import type { ToolRun } from '../types';
import {
  isClockRunning,
  readClock,
  startClock,
  stopClock,
  stoppedClock,
  type Clock,
} from './clock';

export interface Lap {
  id: number;
  /** Stopwatch reading when the lap was taken (ms). */
  time: number;
  /** Length of this lap (ms). */
  lapDuration: number;
}

export interface StopwatchState {
  clock: Clock;
  /** Newest first. */
  laps: Lap[];
  /** When it first started; null until then. */
  startedAt: number | null;
}

export type StopwatchEvent =
  { type: 'TOGGLE'; now: number } | { type: 'LAP'; now: number } | { type: 'RESET' };

export const initialStopwatchState: StopwatchState = {
  clock: stoppedClock,
  laps: [],
  startedAt: null,
};

export const stopwatchElapsedMs = (state: StopwatchState, now: number) =>
  readClock(state.clock, now);

export const isStopwatchRunning = (state: StopwatchState) => isClockRunning(state.clock);

/**
 * The stopwatch as a record, if it stopped at `now`; null before it starts. A
 * run keeps its id through pauses, so saving it again replaces it.
 */
export function stopwatchRun(state: StopwatchState, now: number): ToolRun | null {
  if (state.startedAt === null) return null;
  return {
    id: `stopwatch-${state.startedAt}`,
    tool: 'stopwatch',
    startedAt: state.startedAt,
    endedAt: now,
    plannedMs: null,
    elapsedMs: readClock(state.clock, now),
    laps: state.laps.length,
  };
}

export function stopwatchTransition(state: StopwatchState, event: StopwatchEvent): StopwatchState {
  switch (event.type) {
    case 'TOGGLE':
      return {
        ...state,
        startedAt: state.startedAt ?? event.now,
        clock: isClockRunning(state.clock)
          ? stopClock(state.clock, event.now)
          : startClock(state.clock, event.now),
      };
    case 'LAP': {
      if (!isClockRunning(state.clock)) return state;
      const time = readClock(state.clock, event.now);
      const previous = state.laps[0]?.time ?? 0;
      return {
        ...state,
        laps: [{ id: state.laps.length + 1, time, lapDuration: time - previous }, ...state.laps],
      };
    }
    case 'RESET':
      return initialStopwatchState;
  }
}
