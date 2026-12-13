import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ZenCountdownTimer } from '@/components/timer/ZenCountdownTimer';
import { ZenStopwatch } from '@/components/timer/ZenStopwatch';
import { ToolTimersProvider } from '@/features/timer/ToolTimersContext';
import type { ToolRun } from '@/features/timer/types';
import { buildAppTheme } from '@/theme/buildAppTheme';
import { ThemeProvider } from '@mui/material';
import { services } from '@/services/domain';
import { db } from '@/services/db';

const MIN = 60_000;
const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const show = async (view: React.ReactElement) => {
  render(
    <ThemeProvider theme={buildAppTheme({ theme: 'light' }, false)}>
      <ToolTimersProvider>{view}</ToolTimersProvider>
    </ThemeProvider>,
  );
  await advance(0);
};
const savedTimer = (endedAt: number, minutes = 10): ToolRun => ({
  id: `timer-${endedAt}`,
  tool: 'timer',
  startedAt: endedAt - minutes * MIN,
  endedAt,
  plannedMs: minutes * MIN,
  elapsedMs: minutes * MIN,
  laps: 0,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-05T15:00:00'));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

// The in-memory store is shared, so the empty state comes first
describe('timer history', () => {
  it('shows nothing until a timer has run, then when it ended', async () => {
    await show(<ZenCountdownTimer />);
    expect(screen.queryByRole('button', { name: 'Earlier timers' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Start timer' }));
    await advance(5 * MIN);
    // Nobody looks for an hour
    await advance(60 * MIN);
    expect(screen.getByText('5 min timer ended at 3:05 PM')).toBeVisible();
  });

  it('is still there after a restart, and says so once it was yesterday', async () => {
    await show(<ZenCountdownTimer />);
    expect(screen.getByText('5 min timer ended at 3:05 PM')).toBeInTheDocument();
    // Left open overnight
    await advance(10 * 60 * MIN);
    expect(screen.getByText('5 min timer ended yesterday at 3:05 PM')).toBeInTheDocument();
  });

  it('lists earlier timers by day', async () => {
    await db.toolRuns.save(savedTimer(new Date('2027-01-04T09:30:00').getTime(), 25));
    await show(<ZenCountdownTimer timeFormat="24h" />);
    fireEvent.click(screen.getByRole('button', { name: 'Earlier timers' }));
    await advance(500);

    const dialog = within(screen.getByRole('dialog', { name: 'Earlier timers' }));
    expect(dialog.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Today',
      'Yesterday',
    ]);
    const [latest, earlier] = dialog.getAllByRole('listitem');
    expect(latest).toHaveTextContent(/Ended 15:05.*Started 15:00.*5 min/);
    expect(earlier).toHaveTextContent(/Ended 09:30.*Started 09:05.*25 min/);
  });

  it('leaves out a timer stopped within a second of starting', async () => {
    await show(<ZenCountdownTimer />);
    const before = (await services.toolRuns.list('timer')).length;
    fireEvent.click(screen.getByRole('button', { name: 'Start timer' }));
    await advance(400);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await advance(0);
    expect(await services.toolRuns.list('timer')).toHaveLength(before);
  });

  it('works without its history when that cannot be read or saved', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(db.toolRuns, 'list').mockRejectedValue(new Error('disk'));
    vi.spyOn(db.toolRuns, 'save').mockRejectedValue(new Error('disk'));
    await show(<ZenCountdownTimer />);
    fireEvent.click(screen.getByRole('button', { name: 'Start timer' }));
    await advance(5 * MIN + 250);
    expect(screen.getByRole('button', { name: 'Start timer' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Earlier timers' })).toBeNull();
    expect(error).toHaveBeenCalled();
  });
});

describe('stopwatch history', () => {
  it('shows when it stopped, while paused and after a reset, as one run', async () => {
    await show(<ZenStopwatch />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await advance(2 * MIN);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await advance(30 * MIN);
    expect(screen.getByText('Last stopped at 3:02 PM, on 02:00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await advance(MIN);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await advance(0);
    expect(screen.getByText('Last stopped at 3:33 PM, on 03:00')).toBeInTheDocument();
    expect(await services.toolRuns.list('stopwatch')).toHaveLength(1);
  });
});
