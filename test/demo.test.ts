// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoFolder, isDemo, startFresh } from '../electron/main/demoMode';
import { seedDemo } from '../electron/main/database/demoData';
import { migrate } from '../electron/main/database/migrationRunner';
import { RETENTION_DAYS } from '../electron/main/database/retention';
import * as sessionRepo from '../electron/main/database/repositories/sessionRepo';
import * as planRepo from '../electron/main/database/repositories/planRepo';
import * as dailyHistoryRepo from '../electron/main/database/repositories/dailyHistoryRepo';
import * as challengeRepo from '../electron/main/database/repositories/challengeRepo';
import * as kvRepo from '../electron/main/database/repositories/kvRepo';
import * as snapshotRepo from '../electron/main/database/repositories/snapshotRepo';
import * as toolRunRepo from '../electron/main/database/repositories/toolRunRepo';
import { ipcArgSchemas } from '../electron/main/ipcSchemas';
import { challengeProgress, summarizeDay } from '../src/features/stats/stats';
import { addDays, localDate } from '../src/lib/dates';
import { ChallengeDayStatus, ChallengeStatus, CompletionStatus } from '../src/features/timer/types';
import { storedSessions } from './stored';

describe('demo mode', () => {
  it('is asked for with --demo', () => {
    expect(isDemo(['Focus Sessions.exe', '--demo'])).toBe(true);
    expect(isDemo(['Focus Sessions.exe', '--demographics', 'demo'])).toBe(false);
  });

  it('has a folder of its own in the temporary folder', () => {
    expect(demoFolder('C:\\Temp')).toBe(path.join('C:\\Temp', 'focus-sessions-demo'));
  });

  it('starts over each time: the last demo’s data goes, the rest of its folder stays', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'focus-demo-test-'));
    try {
      fs.mkdirSync(path.join(dir, 'backups'));
      const files = ['focus-sessions.db', 'focus-sessions.db-wal', 'focus-sessions.db-shm'];
      for (const file of [...files, 'backups/old.db', 'lockfile'])
        fs.writeFileSync(path.join(dir, file), 'x');
      startFresh(dir);
      expect(fs.readdirSync(dir)).toEqual(['lockfile']);
      startFresh(dir); // nothing left to clear
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('the sample data', () => {
  let db: Database.Database;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    db = new Database(':memory:');
    migrate(db, null);
  });
  afterEach(() => {
    db.close();
    vi.useRealTimers();
  });

  /** Seeds as if the demo were opened at this local time. */
  const openAt = (time: string) => {
    const now = new Date(time).getTime();
    vi.setSystemTime(now);
    seedDemo(db, now);
    return { now, today: localDate(now) };
  };
  const afternoon = '2026-12-10T15:00:00';

  it('is twelve weeks of history, with days off, all inside what the app keeps', () => {
    const { today } = openAt(afternoon);
    const dates = dailyHistoryRepo.getAllDates(db);
    expect(dates.length).toBeGreaterThan(50);
    expect(dates.length).toBeLessThan(84);
    expect(dates[0]).toBe(today);
    expect(dates.at(-1)! >= addDays(today, -RETENTION_DAYS)).toBe(true);
    expect(dates.at(-1)! <= addDays(today, -80)).toBe(true);
  });

  it.each([
    ['in the afternoon', afternoon],
    ['early in the morning', '2026-12-10T07:15:00'],
    ['just after midnight', '2026-12-10T00:10:00'],
    ['late at night', '2026-12-10T23:50:00'],
  ])('is all in the past when opened %s, with nothing left running', (_when, time) => {
    const { now, today } = openAt(time);
    for (const session of storedSessions(db)) {
      expect(session.endTime!.getTime()).toBeLessThanOrEqual(now);
      expect(session.endTime!.getTime()).toBeGreaterThan(session.startTime.getTime());
    }
    const plans = planRepo.getByDateRange(db, addDays(today, -RETENTION_DAYS), today);
    expect(plans.length).toBeGreaterThan(100);
    expect(plans.filter((p) => p.status === 'active' || p.status === 'interrupted')).toEqual([]);
    expect(snapshotRepo.load(db)).toBeNull();
  });

  it('never overlaps two sessions', () => {
    openAt(afternoon);
    const sessions = storedSessions(db).reverse();
    sessions.slice(1).forEach((session, i) => {
      expect(session.startTime.getTime()).toBeGreaterThanOrEqual(sessions[i].endTime!.getTime());
    });
  });

  it('has some sessions stopped early and some breaks skipped, as real days do', () => {
    openAt(afternoon);
    const statuses = new Set(storedSessions(db).map((s) => s.completionStatus));
    expect(statuses).toEqual(new Set(Object.values(CompletionStatus)));
  });

  it('has focus today and a run of days up to it', () => {
    const { today } = openAt(afternoon);
    expect(sessionRepo.getByDate(db, today).length).toBeGreaterThan(2);
    const stats = kvRepo.get(db, 'lifetime_stats')!;
    expect(stats.currentDayStreak).toBeGreaterThanOrEqual(7);
    expect(stats.overallCompletionRate).toBeGreaterThan(0.7);
    expect(stats.overallCompletionRate).toBeLessThan(1);
  });

  it('is what the app would have stored: valid records and matching day summaries', () => {
    const { today } = openAt(afternoon);
    for (const date of [today, addDays(today, -1), addDays(today, -20)]) {
      const sessions = sessionRepo.getByDate(db, date);
      const plans = planRepo.getByDate(db, date);
      for (const s of sessions) ipcArgSchemas['db:sessions:save'].parse([s]);
      for (const p of plans) ipcArgSchemas['db:plans:save'].parse([p]);
      const stored = dailyHistoryRepo.getByDate(db, date);
      if (!stored) continue;
      const expected = summarizeDay(date, sessions, plans, 0);
      expect({ ...stored, sessions: [], createdAt: 0, updatedAt: 0 }).toEqual({
        ...expected,
        sessions: [],
        createdAt: 0,
        updatedAt: 0,
      });
    }
  });

  it.each(['timer', 'stopwatch'] as const)('has earlier %s runs, all in the past', (tool) => {
    const { now } = openAt(afternoon);
    const runs = toolRunRepo.list(db, tool);
    expect(runs.length).toBeGreaterThan(2);
    for (const run of runs) {
      ipcArgSchemas['db:toolRuns:save'].parse([run]);
      expect(run.endedAt).toBeLessThan(now);
      expect(run.endedAt - run.startedAt).toBeGreaterThanOrEqual(run.elapsedMs);
    }
  });

  it('has challenges to check in today and one already finished', () => {
    const { today } = openAt(afternoon);
    const challenges = challengeRepo.getAll(db);
    const active = challenges.filter((c) => c.status === ChallengeStatus.ACTIVE);
    expect(active.length).toBeGreaterThanOrEqual(2);
    const marks = active.map((c) => c.days.find((d) => d.date === today)!.status);
    expect(marks).toContain(ChallengeDayStatus.PENDING);
    expect(marks).toContain(ChallengeDayStatus.COMPLETED);
    expect(challenges.filter((c) => c.status === ChallengeStatus.COMPLETED)).toHaveLength(1);
    for (const c of challenges) {
      ipcArgSchemas['db:challenges:save'].parse([c]);
      expect(c).toMatchObject(challengeProgress(c));
      const future = c.days.filter((d) => d.date > today);
      expect(future.every((d) => d.status === ChallengeDayStatus.PENDING)).toBe(true);
    }
  });

  it('opens past the welcome, and closing the window quits', () => {
    openAt(afternoon);
    const state = kvRepo.get(db, 'app_state')!;
    expect(state.welcomed).toBe(true);
    expect(state.settings.closeAction).toBe('quit');
  });

  it('is the same for the same moment', () => {
    openAt(afternoon);
    const dump = () => [storedSessions(db), challengeRepo.getAll(db)];
    const first = dump();
    db.close();
    db = new Database(':memory:');
    migrate(db, null);
    openAt(afternoon);
    expect(dump()).toEqual(first);
  });
});
