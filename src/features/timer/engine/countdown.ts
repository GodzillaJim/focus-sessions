/**
 * The countdown tool as a pure state machine:
 * idle ──START──▶ running ⇄ paused; TICK at zero ──▶ idle (+ `finished`); RESET ──▶ idle.
 */
import type { ToolRun } from '../types';
import { readClock, startClock, stopClock, stoppedClock, type Clock } from './clock';

export type CountdownPhase = 'idle' | 'running' | 'paused';

export interface CountdownState {
  phase: CountdownPhase;
  durationMs: number;
  clock: Clock;
  startedAt: number;
  /** While paused, when that was. */
  pausedAt: number | null;
}

export type CountdownEvent =
  | { type: 'START'; now: number; seconds: number }
  | { type: 'PAUSE'; now: number }
  | { type: 'RESUME'; now: number }
  | { type: 'TICK'; now: number }
  | { type: 'RESET' };

export type CountdownEffect = 'finished';

export const initialCountdownState: CountdownState = {
  phase: 'idle',
  durationMs: 0,
  clock: stoppedClock,
  startedAt: 0,
  pausedAt: null,
};

export function countdownRemainingMs(state: CountdownState, now: number): number {
  if (state.phase === 'idle') return 0;
  return Math.max(0, state.durationMs - readClock(state.clock, now));
}

/** Whole seconds left, rounded up. */
export function countdownRemainingSeconds(state: CountdownState, now: number): number {
  return Math.ceil(countdownRemainingMs(state, now) / 1000);
}

export function countdownProgress(state: CountdownState, now: number): number {
  if (state.phase === 'idle' || state.durationMs <= 0) return 0;
  return Math.max(0, Math.min(100, (readClock(state.clock, now) / state.durationMs) * 100));
}

/**
 * The countdown as a record, if it were over at `now`; null while idle. The end
 * comes from the clock: one that ran out while the computer slept ended when
 * the time was up, not when that was noticed.
 */
export function countdownRun(state: CountdownState, now: number): ToolRun | null {
  if (state.phase === 'idle') return null;
  const { clock, durationMs, startedAt } = state;
  const elapsedMs = durationMs - countdownRemainingMs(state, now);
  const endedAt =
    clock.runningSince === null
      ? (state.pausedAt ?? now)
      : clock.runningSince + elapsedMs - clock.elapsedMs;
  return {
    id: `timer-${startedAt}`,
    tool: 'timer',
    startedAt,
    endedAt,
    plannedMs: durationMs,
    elapsedMs,
    laps: 0,
  };
}

export function countdownTransition(
  state: CountdownState,
  event: CountdownEvent,
): { state: CountdownState; effects: CountdownEffect[] } {
  const same = { state, effects: [] as CountdownEffect[] };
  switch (event.type) {
    case 'START':
      if (state.phase !== 'idle' || event.seconds <= 0) return same;
      return {
        state: {
          phase: 'running',
          durationMs: event.seconds * 1000,
          clock: startClock(stoppedClock, event.now),
          startedAt: event.now,
          pausedAt: null,
        },
        effects: [],
      };
    case 'PAUSE':
      if (state.phase !== 'running') return same;
      // Already over, though no tick has said so yet
      if (countdownRemainingMs(state, event.now) === 0) {
        return countdownTransition(state, { type: 'TICK', now: event.now });
      }
      return {
        state: {
          ...state,
          phase: 'paused',
          clock: stopClock(state.clock, event.now),
          pausedAt: event.now,
        },
        effects: [],
      };
    case 'RESUME':
      if (state.phase !== 'paused') return same;
      return {
        state: {
          ...state,
          phase: 'running',
          clock: startClock(state.clock, event.now),
          pausedAt: null,
        },
        effects: [],
      };
    case 'TICK':
      if (state.phase !== 'running' || countdownRemainingMs(state, event.now) > 0) return same;
      return { state: initialCountdownState, effects: ['finished'] };
    case 'RESET':
      if (state.phase === 'idle') return same;
      return { state: initialCountdownState, effects: [] };
  }
}
