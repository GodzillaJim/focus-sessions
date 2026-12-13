import { describe, expect, it } from 'vitest';
import { lastRunText, runDay, runLength } from '../toolRunCopy';
import type { ToolRun } from '../types';

const at = (time: string) => new Date(time).getTime();
const NOW = at('2026-12-13T17:00:00');
const MIN = 60_000;

const timer = (endedAt: number, minutes = 10, elapsedMs = minutes * MIN): ToolRun => ({
  id: 't',
  tool: 'timer',
  startedAt: endedAt - elapsedMs,
  endedAt,
  plannedMs: minutes * MIN,
  elapsedMs,
  laps: 0,
});
const stopwatch = (endedAt: number, elapsedMs: number, laps = 0): ToolRun => ({
  ...timer(endedAt),
  tool: 'stopwatch',
  plannedMs: null,
  elapsedMs,
  laps,
});

describe('lastRunText', () => {
  it('says when a timer ended', () => {
    expect(lastRunText(timer(at('2026-12-13T15:42:30')), NOW, '12h')).toBe(
      '10 min timer ended at 3:42 PM',
    );
    expect(lastRunText(timer(at('2026-12-13T15:42:30')), NOW, '24h')).toBe(
      '10 min timer ended at 15:42',
    );
  });

  it('tells a timer stopped early from one that ran out', () => {
    expect(lastRunText(timer(at('2026-12-13T15:42:00'), 10, 4 * MIN), NOW, '12h')).toBe(
      '10 min timer stopped early at 3:42 PM',
    );
  });

  it('gives the day when it was not today', () => {
    expect(lastRunText(timer(at('2026-12-12T23:50:00')), NOW, '12h')).toBe(
      '10 min timer ended yesterday at 11:50 PM',
    );
    expect(lastRunText(timer(at('2026-12-03T09:05:00')), NOW, '12h')).toBe(
      '10 min timer ended on Dec 3 at 9:05 AM',
    );
  });

  it('says where the stopwatch stopped, and when', () => {
    expect(lastRunText(stopwatch(at('2026-12-13T15:42:00'), 754_000), NOW, '12h')).toBe(
      'Last stopped at 3:42 PM, on 12:34',
    );
  });
});

describe('runLength', () => {
  it.each([
    [timer(NOW), '10 min'],
    [timer(NOW, 10, 4 * MIN + 10_400), '04:10 of 10 min'],
    [stopwatch(NOW, 3_723_000), '1:02:03'],
    [stopwatch(NOW, 754_900, 1), '12:34, 1 lap'],
    [stopwatch(NOW, 754_000, 3), '12:34, 3 laps'],
  ])('%#: %s', (run, text) => expect(runLength(run)).toBe(text));
});

describe('runDay', () => {
  it.each([
    ['2026-12-13T00:01:00', 'Today'],
    ['2026-12-12T23:59:00', 'Yesterday'],
    ['2026-12-03T12:00:00', 'Thursday, December 3'],
  ])('%s → %s', (time, label) => expect(runDay(at(time), NOW)).toBe(label));
});
