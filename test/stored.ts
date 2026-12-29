import type Database from 'better-sqlite3';
import * as planRepo from '../electron/main/database/repositories/planRepo';
import * as sessionRepo from '../electron/main/database/repositories/sessionRepo';
import type { SessionPlan, SessionRecord } from '../src/features/timer/types';

/** Every session in `db`, newest first, read back a day at a time as the app does. */
export function storedSessions(db: Database.Database): SessionRecord[] {
  const days = db
    .prepare('SELECT DISTINCT created_date AS date FROM sessions ORDER BY created_date DESC')
    .all() as { date: string }[];
  return days.flatMap(({ date }) => sessionRepo.getByDate(db, date).reverse());
}

/** One plan, or null when `db` doesn't have it. */
export const storedPlan = (db: Database.Database, id: string): SessionPlan | null =>
  planRepo.getByDateRange(db, '1970-01-02', '2999-12-31').find((plan) => plan.id === id) ?? null;
