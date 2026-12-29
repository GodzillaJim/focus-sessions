import { describe, expect, it } from 'vitest';
import { readClock, startClock, stopClock, stoppedClock } from '../clock';
import {
  countdownProgress,
  countdownRemainingSeconds,
  countdownRun,
  countdownTransition,
  initialCountdownState,
  type CountdownEvent,
  type CountdownState,
} from '../countdown';
import {
  initialStopwatchState,
  isStopwatchRunning,
  stopwatchElapsedMs,
  stopwatchRun,
  stopwatchTransition,
} from '../stopwatch';
import { focusSummary, formatClock } from '../format';
import { splitIntoSegments } from '../plan';
import { SessionType } from '../../types';

const T0 = 1_000_000;

describe('clock', () => {
  it('measures running spans against wall time', () => {
    const running = startClock(stoppedClock, T0);
    expect(readClock(running, T0 + 1234)).toBe(1234);
    expect(startClock(running, T0 + 999)).toBe(running); // already running

    const stopped = stopClock(running, T0 + 2000);
    expect(readClock(stopped, T0 + 9000)).toBe(2000);
    expect(stopClock(stopped, T0 + 9000)).toBe(stopped); // already stopped

    expect(readClock(startClock(stopped, T0 + 5000), T0 + 6000)).toBe(3000);
  });
});

describe('countdown', () => {
  const run = (events: CountdownEvent[], from: CountdownState = initialCountdownState) => {
    let state = from;
    const effects: string[] = [];
    for (const e of events) {
      const r = countdownTransition(state, e);
      state = r.state;
      effects.push(...r.effects);
    }
    return { state, effects };
  };

  it('counts down, pauses and resumes', () => {
    const { state } = run([
      { type: 'START', now: T0, seconds: 60 },
      { type: 'PAUSE', now: T0 + 10_000 },
    ]);
    expect(state.phase).toBe('paused');
    expect(countdownRemainingSeconds(state, T0 + 50_000)).toBe(50);

    const resumed = run([{ type: 'RESUME', now: T0 + 50_000 }], state).state;
    expect(countdownRemainingSeconds(resumed, T0 + 60_000)).toBe(40);
    expect(countdownProgress(resumed, T0 + 60_000)).toBeCloseTo(33.33, 1);
  });

  it('finishes at zero and notifies once', () => {
    const started = run([{ type: 'START', now: T0, seconds: 5 }]).state;
    expect(countdownTransition(started, { type: 'TICK', now: T0 + 4999 }).state).toBe(started);
    const { state, effects } = run([{ type: 'TICK', now: T0 + 5000 }], started);
    expect(state).toBe(initialCountdownState);
    expect(effects).toEqual(['finished']);
  });

  it('resets without notifying', () => {
    const { state, effects } = run([{ type: 'START', now: T0, seconds: 5 }, { type: 'RESET' }]);
    expect(state).toBe(initialCountdownState);
    expect(effects).toEqual([]);
  });

  it('finishes, rather than pausing at zero, when Pause comes after the end', () => {
    const started = run([{ type: 'START', now: T0, seconds: 5 }]).state;
    const { state, effects } = run([{ type: 'PAUSE', now: T0 + 6000 }], started);
    expect(state).toBe(initialCountdownState);
    expect(effects).toEqual(['finished']);
  });

  describe('its record', () => {
    const start: CountdownEvent = { type: 'START', now: T0, seconds: 60 };

    it('ends when the time ran out, however late that was noticed (asleep, say)', () => {
      const { state } = run([start]);
      expect(countdownRun(state, T0 + 3_600_000)).toEqual({
        id: `timer-${T0}`,
        tool: 'timer',
        startedAt: T0,
        endedAt: T0 + 60_000,
        plannedMs: 60_000,
        elapsedMs: 60_000,
        laps: 0,
      });
    });

    it('moves the end by the time spent paused', () => {
      const { state } = run([
        start,
        { type: 'PAUSE', now: T0 + 10_000 },
        { type: 'RESUME', now: T0 + 40_000 },
      ]);
      expect(countdownRun(state, T0 + 500_000)).toMatchObject({
        startedAt: T0,
        endedAt: T0 + 90_000,
        elapsedMs: 60_000,
      });
    });

    it('stopped early, ends when it last ran', () => {
      const running = run([start]).state;
      expect(countdownRun(running, T0 + 20_000)).toMatchObject({
        endedAt: T0 + 20_000,
        elapsedMs: 20_000,
        plannedMs: 60_000,
      });
      // Paused, then reset much later: it stopped at the pause
      const paused = run([{ type: 'PAUSE', now: T0 + 20_000 }], running).state;
      expect(countdownRun(paused, T0 + 900_000)).toMatchObject({
        endedAt: T0 + 20_000,
        elapsedMs: 20_000,
      });
    });

    it('is nothing while idle', () => {
      expect(countdownRun(initialCountdownState, T0)).toBeNull();
    });
  });

  it('ignores events that do not apply', () => {
    const idle = initialCountdownState;
    for (const e of [
      { type: 'PAUSE', now: T0 },
      { type: 'RESUME', now: T0 },
      { type: 'TICK', now: T0 },
      { type: 'RESET' },
      { type: 'START', now: T0, seconds: 0 },
    ] as CountdownEvent[]) {
      expect(countdownTransition(idle, e).state).toBe(idle);
    }
    const running = run([{ type: 'START', now: T0, seconds: 5 }]).state;
    expect(countdownTransition(running, { type: 'START', now: T0, seconds: 9 }).state).toBe(
      running,
    );
    expect(countdownTransition(running, { type: 'RESUME', now: T0 }).state).toBe(running);
    expect(countdownRemainingSeconds(idle, T0)).toBe(0);
    expect(countdownProgress(idle, T0)).toBe(0);
  });
});

describe('stopwatch', () => {
  it('runs, pauses and keeps laps (newest first)', () => {
    let s = stopwatchTransition(initialStopwatchState, { type: 'TOGGLE', now: T0 });
    expect(isStopwatchRunning(s)).toBe(true);
    s = stopwatchTransition(s, { type: 'LAP', now: T0 + 1500 });
    s = stopwatchTransition(s, { type: 'LAP', now: T0 + 4000 });
    expect(s.laps).toEqual([
      { id: 2, time: 4000, lapDuration: 2500 },
      { id: 1, time: 1500, lapDuration: 1500 },
    ]);

    s = stopwatchTransition(s, { type: 'TOGGLE', now: T0 + 5000 });
    expect(isStopwatchRunning(s)).toBe(false);
    expect(stopwatchElapsedMs(s, T0 + 60_000)).toBe(5000);
    expect(stopwatchTransition(s, { type: 'LAP', now: T0 + 6000 })).toBe(s); // no laps while paused

    expect(stopwatchTransition(s, { type: 'RESET' })).toBe(initialStopwatchState);
  });

  it('keeps one record across pauses, ending when it last stopped', () => {
    expect(stopwatchRun(initialStopwatchState, T0)).toBeNull();
    let s = stopwatchTransition(initialStopwatchState, { type: 'TOGGLE', now: T0 });
    s = stopwatchTransition(s, { type: 'LAP', now: T0 + 1500 });
    const first = stopwatchRun(s, T0 + 5000);
    expect(first).toEqual({
      id: `stopwatch-${T0}`,
      tool: 'stopwatch',
      startedAt: T0,
      endedAt: T0 + 5000,
      plannedMs: null,
      elapsedMs: 5000,
      laps: 1,
    });

    s = stopwatchTransition(s, { type: 'TOGGLE', now: T0 + 5000 });
    s = stopwatchTransition(s, { type: 'TOGGLE', now: T0 + 60_000 });
    expect(stopwatchRun(s, T0 + 62_000)).toEqual({
      ...first,
      endedAt: T0 + 62_000,
      elapsedMs: 7000,
    });
  });
});

describe('formatClock', () => {
  it.each([
    [0, '00:00'],
    [59, '00:59'],
    [1500, '25:00'],
    [3600, '1:00:00'],
    [5400, '1:30:00'],
    [-5, '00:00'],
  ])('%i s → %s', (seconds, text) => {
    expect(formatClock(seconds)).toBe(text);
  });
});

describe('focusSummary', () => {
  it.each([
    [0, 'Under a minute of focus.'],
    [29, 'Under a minute of focus.'],
    [60, '1 minute of focus.'],
    [1500, '25 minutes of focus.'],
    [3600, '1 hour of focus.'],
    [12000, '3 hours 20 minutes of focus.'],
  ])('%i s → %s', (seconds, text) => {
    expect(focusSummary(seconds)).toBe(text);
  });
});

describe('splitIntoSegments', () => {
  it('alternates focus and break, never exceeding the total', () => {
    const specs = splitIntoSegments(65, { focusDuration: 25, shortBreakDuration: 5 });
    expect(specs.map((s) => s.duration / 60)).toEqual([25, 5, 25, 5, 5]);
    expect(specs.map((s) => s.type)).toEqual([
      SessionType.FOCUS,
      SessionType.SHORT_BREAK,
      SessionType.FOCUS,
      SessionType.SHORT_BREAK,
      SessionType.FOCUS,
    ]);
  });

  it('returns nothing for a zero or negative total', () => {
    expect(splitIntoSegments(0, { focusDuration: 25, shortBreakDuration: 5 })).toEqual([]);
    expect(splitIntoSegments(-3, { focusDuration: 25, shortBreakDuration: 5 })).toEqual([]);
  });
});
