/**
 * Made-up history for demo mode: twelve weeks of sessions, today's included,
 * and a few challenges. Every session is run through the real timer engine, so
 * the records, plans and summaries are the ones the app would have stored.
 *
 * The same moment always gives the same data.
 */
import type Database from 'better-sqlite3';
import { seededRandom } from '../../../src/features/climb/mountain';
import {
  challengeProgress,
  challengeStatus,
  summarizeDay,
  summarizeLifetime,
} from '../../../src/features/stats/stats';
import {
  initialFocusState,
  isBreakSegment,
  transition,
  type FocusEvent,
} from '../../../src/features/timer/engine/focusMachine';
import {
  ChallengeDayStatus,
  ChallengeStatus,
  DEFAULT_SETTINGS,
  createChallengeDays,
  type AppSettings,
  type Challenge,
  type DailyHistory,
  type SessionPlan,
  type SessionRecord,
  type ToolRun,
} from '../../../src/features/timer/types';
import { addDays, localDate, startOfLocalDay } from '../../../src/lib/dates';
import * as challengeRepo from './repositories/challengeRepo';
import * as dailyHistoryRepo from './repositories/dailyHistoryRepo';
import * as kvRepo from './repositories/kvRepo';
import * as planRepo from './repositories/planRepo';
import * as sessionRepo from './repositories/sessionRepo';
import * as toolRunRepo from './repositories/toolRunRepo';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** As many as History's twelve-week map shows. */
const DAYS = 84;
/** No days off this recently, so there is a run of days to show. */
const CURRENT_RUN = 12;
/** A slower week, as everyone has. */
const isQuietWeek = (daysAgo: number) => daysAgo >= 33 && daysAgo < 40;

type Random = () => number;
const between = (random: Random, min: number, max: number) =>
  Math.round(min + random() * (max - min));
const pick = <T>(random: Random, options: readonly T[]): T =>
  options[Math.floor(random() * options.length)];

interface Run {
  plan: SessionPlan;
  sessions: SessionRecord[];
  end: number;
}

/**
 * Runs one planned session from `start`. Most finish; some are stopped partway
 * through their last focus block, some skip a break, some are paused a while.
 */
function runSession(start: number, minutes: number, random: Random, newId: () => string): Run {
  const stopsEarly = random() < 0.13;
  let state = initialFocusState;
  let plan: SessionPlan | null = null;
  const sessions: SessionRecord[] = [];
  const send = (event: FocusEvent & { now: number }) => {
    // The ticks in between change nothing; without them a long gap would look like sleep
    const result = transition({ ...state, lastTickAt: event.now }, event, { newId });
    state = result.state;
    for (const effect of result.effects) {
      if (effect.type === 'savePlan') plan = effect.plan;
      if (effect.type === 'recordSession') sessions.push(effect.record);
    }
  };

  let now = start;
  send({ type: 'START', now, totalMinutes: minutes, settings: DEFAULT_SETTINGS });
  const segments = state.plan!.segments;
  const lastFocus = segments.findLastIndex((s) => !isBreakSegment(s));
  for (const [index, segment] of segments.entries()) {
    const length = segment.plannedDuration * 1000;
    if (stopsEarly && index === lastFocus) {
      now += Math.round(length * (0.35 + random() * 0.5));
      send({ type: 'STOP', now });
      break;
    }
    if (isBreakSegment(segment) && index < segments.length - 1 && random() < 0.15) {
      now += between(random, 40, 110) * 1000;
      send({ type: 'SKIP', now });
      continue;
    }
    if (!isBreakSegment(segment) && random() < 0.12) {
      send({ type: 'PAUSE', now: now + length / 2 });
      now += between(random, 2, 7) * MINUTE;
      send({ type: 'RESUME', now: now + length / 2 });
    }
    now += length;
    send({ type: 'TICK', now });
  }
  return { plan: plan!, sessions, end: now };
}

/** How many sessions a day gets: more on weekdays, few at weekends, some days none. */
function sessionCount(date: string, daysAgo: number, random: Random): number {
  const weekday = startOfLocalDay(date).getDay();
  const isWeekend = weekday === 0 || weekday === 6;
  const works = random() < (isWeekend ? 0.3 : 0.93);
  if (daysAgo === 0) return 4;
  if (!works && daysAgo >= CURRENT_RUN && daysAgo < DAYS - 1) return 0;
  if (isWeekend) return 1;
  return isQuietWeek(daysAgo) ? between(random, 1, 2) : between(random, 1, 4);
}

/** A day's sessions, moved `shift` ms from when they would naturally start. */
function runDay(date: string, daysAgo: number, shift = 0): Run[] {
  const random = seededRandom(4021 + daysAgo * 7919);
  let id = 0;
  const newId = () => `demo-${date}-${id++}`;
  const count = sessionCount(date, daysAgo, random);
  const day = startOfLocalDay(date);
  let start = day.setHours(8, between(random, 25, 100)) + shift;
  return Array.from({ length: count }, (_, i) => {
    const run = runSession(start, pick(random, [25, 25, 45, 60, 60, 90]), random, newId);
    // Lunch after the second
    start = run.end + between(random, 12, 45) * MINUTE + (i === 1 ? 50 * MINUTE : 0);
    return run;
  });
}

/** Today so far: the last session ended a little while ago, however early the demo opens. */
function runToday(date: string, now: number): Run[] {
  const latestEnd = now - 12 * MINUTE;
  const end = runDay(date, 0).at(-1)!.end;
  const earliest = startOfLocalDay(date).setHours(5);
  return runDay(date, 0, Math.min(0, latestEnd - end)).filter(
    (run) => run.sessions[0].startTime.getTime() >= earliest,
  );
}

interface SampleChallenge {
  name: string;
  description?: string;
  days: number;
  startedDaysAgo: number;
  missedDaysAgo?: number[];
  /** Today is still to be marked. */
  todayOpen?: boolean;
}

const CHALLENGES: SampleChallenge[] = [
  {
    name: 'No phone before breakfast',
    days: 7,
    startedDaysAgo: 31,
  },
  {
    name: 'Write before email',
    description: 'One focus block on the draft before opening the inbox.',
    days: 30,
    startedDaysAgo: 17,
    missedDaysAgo: [11, 5],
    todayOpen: true,
  },
  { name: 'Walk at lunch', days: 30, startedDaysAgo: 8 },
];

function runChallenge(sample: SampleChallenge, today: string, now: number): Challenge {
  const startDate = addDays(today, -sample.startedDaysAgo);
  const endDate = addDays(startDate, sample.days - 1);
  const lastMarked = sample.todayOpen ? addDays(today, -1) : today;
  const missed = new Set(sample.missedDaysAgo?.map((daysAgo) => addDays(today, -daysAgo)));
  const days = createChallengeDays(startDate, endDate).map((day) =>
    day.date > lastMarked
      ? day
      : {
          ...day,
          status: missed.has(day.date) ? ChallengeDayStatus.FAILED : ChallengeDayStatus.COMPLETED,
          markedAt: new Date(Math.min(now, startOfLocalDay(day.date).getTime() + 20 * HOUR)),
        },
  );
  const createdAt = startOfLocalDay(startDate);
  createdAt.setHours(8);
  const challenge: Challenge = {
    id: `demo-challenge-${sample.startedDaysAgo}`,
    name: sample.name,
    description: sample.description,
    startDate,
    endDate,
    durationDays: sample.days,
    status: ChallengeStatus.ACTIVE,
    days,
    createdAt,
    updatedAt: days.findLast((day) => day.markedAt)?.markedAt ?? createdAt,
    completedDays: 0,
    failedDays: 0,
    currentStreak: 0,
    longestStreak: 0,
  };
  const marked = { ...challenge, ...challengeProgress(challenge) };
  return { ...marked, status: challengeStatus(marked, today) };
}

/** Earlier runs of the timer and stopwatch: minutes ago, and minutes on the clock. */
const TOOL_RUNS: { ago: number; ran: number; planned?: number; laps?: number }[] = [
  { ago: 38, ran: 10, planned: 10 },
  { ago: 190, ran: 15, planned: 15 },
  { ago: 1_500, ran: 3.4, planned: 5 },
  { ago: 1_610, ran: 30, planned: 30 },
  { ago: 55, ran: 7.3, laps: 3 },
  { ago: 1_460, ran: 21.6 },
  { ago: 4_400, ran: 12.1, laps: 5 },
];

function toolRun({ ago, ran, planned, laps = 0 }: (typeof TOOL_RUNS)[number], now: number) {
  const endedAt = now - ago * MINUTE;
  const elapsedMs = ran * MINUTE;
  const tool: ToolRun['tool'] = planned ? 'timer' : 'stopwatch';
  const plannedMs = planned ? planned * MINUTE : null;
  return {
    id: `demo-${tool}-${ago}`,
    tool,
    startedAt: endedAt - elapsedMs,
    endedAt,
    plannedMs,
    elapsedMs,
    laps,
  };
}

const SETTINGS: AppSettings = {
  ...DEFAULT_SETTINGS,
  // Opens on the layout that shows today beside the timer
  layout: 'dashboard',
  // Nothing is left behind in the tray
  closeAction: 'quit',
  // Windows may deliver a click on one to the person's own copy: both have the same app ID
  enableSystemNotifications: false,
};

/** Fills a new, migrated database with the sample data as of `now`. */
export function seedDemo(db: Database.Database, now = Date.now()): void {
  const today = localDate(now);
  const history: DailyHistory[] = [];
  db.transaction(() => {
    for (let daysAgo = DAYS - 1; daysAgo >= 0; daysAgo--) {
      const date = addDays(today, -daysAgo);
      const runs = daysAgo === 0 ? runToday(date, now) : runDay(date, daysAgo);
      if (runs.length === 0) continue;
      const sessions = runs.flatMap((run) => run.sessions);
      const plans = runs.map((run) => run.plan);
      for (const session of sessions) sessionRepo.insert(db, session);
      for (const plan of plans) planRepo.saveWithSegments(db, plan);
      const day = summarizeDay(date, sessions, plans, runs.at(-1)!.end);
      dailyHistoryRepo.save(db, day);
      history.push(day);
    }
    for (const sample of CHALLENGES) {
      challengeRepo.saveWithDays(db, runChallenge(sample, today, now));
    }
    for (const run of TOOL_RUNS) toolRunRepo.save(db, toolRun(run, now));
    kvRepo.set(db, 'lifetime_stats', summarizeLifetime(history, now));
    kvRepo.set(db, 'app_state', {
      version: '1.0.0',
      currentSession: null,
      dailyHistory: null,
      settings: SETTINGS,
      lastActiveDate: today,
      welcomed: true,
    });
  })();
}
