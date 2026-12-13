import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  countdownProgress,
  countdownRemainingSeconds,
  countdownRun,
  countdownTransition,
  initialCountdownState,
  type CountdownEvent,
} from '@/features/timer/engine/countdown';
import {
  initialStopwatchState,
  isStopwatchRunning,
  stopwatchElapsedMs,
  stopwatchRun,
  stopwatchTransition,
  type StopwatchEvent,
} from '@/features/timer/engine/stopwatch';
import { services } from '@/services/domain';
import { notificationService } from '@/services/notificationService';
import { useTickSound } from './useTickSound';

/** Re-samples the clock every `intervalMs` while `active`; returns the latest reading. */
function useNow(active: boolean, intervalMs: number): [number, (now: number) => void] {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);
  return [now, setNow];
}

/** The countdown tool: a single pausable countdown that notifies when it ends. */
export function useCountdown() {
  const [state, setState] = useState(initialCountdownState);
  const stateRef = useRef(state);
  const running = state.phase === 'running';
  const [now, setNow] = useNow(running, 250);

  const dispatch = useCallback(
    (event: CountdownEvent) => {
      const at = 'now' in event ? event.now : Date.now();
      const run = countdownRun(stateRef.current, at);
      const { state: next, effects } = countdownTransition(stateRef.current, event);
      stateRef.current = next;
      setState(next);
      setNow(at);
      // Over, at zero or by a reset
      if (run && next.phase === 'idle') void services.toolRuns.add(run);
      if (run && effects.includes('finished')) {
        notificationService.showNotification({
          type: 'session_complete',
          cue: 'timer-done',
          title: 'Timer done',
          body: `Your ${Math.round(run.plannedMs! / 60_000)} min timer ended at ${notificationService.clockTime(run.endedAt)}.`,
          timestamp: new Date(),
        });
      }
    },
    [setNow],
  );

  // Each clock sample is also a TICK, so the end is detected promptly
  useEffect(() => {
    if (running) dispatch({ type: 'TICK', now });
  }, [running, now, dispatch]);

  const remaining = countdownRemainingSeconds(state, now);
  useTickSound(remaining, running);

  const actions = useMemo(
    () => ({
      start: (seconds: number) => dispatch({ type: 'START', now: Date.now(), seconds }),
      pause: () => dispatch({ type: 'PAUSE', now: Date.now() }),
      resume: () => dispatch({ type: 'RESUME', now: Date.now() }),
      reset: () => dispatch({ type: 'RESET' }),
    }),
    [dispatch],
  );

  return {
    isActive: state.phase !== 'idle',
    isRunning: running,
    isPaused: state.phase === 'paused',
    remainingSeconds: remaining,
    progress: countdownProgress(state, now),
    endsAt: now + remaining * 1000,
    actions,
  };
}

/** The stopwatch tool, with laps. */
export function useStopwatch() {
  const [state, setState] = useState(initialStopwatchState);
  const stateRef = useRef(state);
  const running = isStopwatchRunning(state);
  const [now, setNow] = useNow(running, 31);

  const dispatch = useCallback(
    (event: StopwatchEvent) => {
      const at = 'now' in event ? event.now : Date.now();
      const previous = stateRef.current;
      stateRef.current = stopwatchTransition(previous, event);
      setState(stateRef.current);
      setNow(at);
      if (isStopwatchRunning(previous) && !isStopwatchRunning(stateRef.current)) {
        const run = stopwatchRun(previous, at);
        if (run) void services.toolRuns.add(run);
      }
    },
    [setNow],
  );

  const actions = useMemo(
    () => ({
      toggle: () => dispatch({ type: 'TOGGLE', now: Date.now() }),
      lap: () => dispatch({ type: 'LAP', now: Date.now() }),
      reset: () => dispatch({ type: 'RESET' }),
    }),
    [dispatch],
  );

  return {
    isRunning: running,
    elapsedMs: stopwatchElapsedMs(state, now),
    laps: state.laps,
    actions,
  };
}
