import { describe, expect, it } from 'vitest';
import { SessionType, type SessionPlan, type SessionPlanSegment } from '@/features/timer/types';
import { finalizeOrphan } from '../plans';

const START = Date.parse('2026-03-10T09:00:00Z');
const MIN = 60_000;
/** The next launch, long after the crash. */
const NOW = START + 600 * MIN;

const segment = (index: number, extra: Partial<SessionPlanSegment>): SessionPlanSegment => ({
  id: `s${index}`,
  index,
  type: SessionType.FOCUS,
  plannedDuration: 25 * 60,
  actualDuration: null,
  expectedStartTime: START,
  expectedEndTime: START,
  actualStartTime: null,
  actualEndTime: null,
  status: 'pending',
  pausedTime: 0,
  elapsedAtLastUpdate: 0,
  ...extra,
});

/** A plan a crash left running, last saved `savedAfter` minutes in. */
const orphan = (segments: SessionPlanSegment[], savedAfter = 35): SessionPlan => ({
  id: 'p1',
  createdAt: START,
  status: 'active',
  segments,
  currentSegmentIndex: segments.length - 1,
  settings: { focusDuration: 25, shortBreakDuration: 5 },
  expectedEndTime: START + 50 * MIN,
  actualEndTime: null,
  interruptedAt: null,
  totalPlannedDuration: 3000,
  totalElapsed: 0,
  lastUpdated: START + savedAfter * MIN,
});

const done = segment(0, {
  status: 'completed',
  actualDuration: 25 * 60,
  actualStartTime: START,
  actualEndTime: START + 25 * MIN,
});

describe('a plan left running by a crash', () => {
  it('ends when it was last saved, not when the app was opened again', () => {
    const running = segment(1, { status: 'in_progress', actualStartTime: START + 25 * MIN });
    const plan = finalizeOrphan(orphan([done, running]), NOW);
    const lastSaved = START + 35 * MIN;
    expect(plan).toMatchObject({
      status: 'interrupted',
      interruptedAt: lastSaved,
      actualEndTime: lastSaved,
      lastUpdated: NOW,
      totalElapsed: 35 * 60,
    });
    expect(plan.segments[0]).toEqual(done);
    expect(plan.segments[1]).toMatchObject({
      status: 'interrupted',
      actualEndTime: lastSaved,
      actualDuration: 10 * 60,
    });
  });

  it('leaves a segment that had already finished as it was', () => {
    const plan = finalizeOrphan(orphan([done]), NOW);
    expect(plan.status).toBe('interrupted');
    expect(plan.segments).toEqual([done]);
    expect(plan.totalElapsed).toBe(25 * 60);
  });

  it('uses the progress last saved when it is not known when the segment started', () => {
    const plan = finalizeOrphan(orphan([segment(0, { elapsedAtLastUpdate: 90 })]), NOW);
    expect(plan.segments[0]).toMatchObject({ status: 'interrupted', actualDuration: 90 });
  });

  it('counts nothing for a segment that never began', () => {
    const plan = finalizeOrphan(orphan([done, segment(1, {})]), NOW);
    expect(plan.segments[1].actualDuration).toBe(0);
    expect(plan.totalElapsed).toBe(25 * 60);
  });

  it('never counts less than nothing when the clock was set back', () => {
    const running = segment(0, { status: 'in_progress', actualStartTime: START + 40 * MIN });
    expect(finalizeOrphan(orphan([running]), NOW).segments[0].actualDuration).toBe(0);
  });

  it('falls back to when it was made if it was never saved again', () => {
    const plan = { ...orphan([segment(0, {})]), lastUpdated: 0 };
    expect(finalizeOrphan(plan, NOW).interruptedAt).toBe(START);
  });
});
