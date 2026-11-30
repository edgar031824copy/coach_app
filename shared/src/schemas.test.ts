import { describe, it, expect } from 'vitest';
import type { ZodType } from 'zod';
import {
  DaySchema, LevelSchema, OnboardingSchema, SessionSchema, PlanDaySchema, PlanSchema,
  CoachResponseSchema, PlanRecordSchema, PlanResponseSchema, PlansResponseSchema, ApiErrorSchema, MovementSchema,
} from './index.js';

const session = { discipline: 'running', description: 'Easy 5 km', intensity: 'easy', source: 'athlete' };
const planDay = { day: 'mon', sessions: [session], combinedLoadNote: null };
const plan = { days: [planDay], recommendations: ['Sleep'], safetyNote: null };
const onboarding = {
  goal: 'Run a half marathon', runningLevel: 'intermediate', crossfitLevel: 'beginner', injuries: '',
  runningDays: ['mon', 'wed'], crossfitDays: ['tue'], existingRunningPlan: null, pastedPlanWeek: null,
  weeklyTraining: null, targetEvent: null,
};
const record = { id: 1, plan, onboarding, createdAt: '2026-11-08T10:00:00.000Z', weekStart: '2026-11-02' };

// One accepted and one rejected sample per schema.
const cases: [string, ZodType, unknown, unknown][] = [
  ['Day', DaySchema, 'mon', 'monday'],
  ['Level', LevelSchema, 'advanced', 'expert'],
  ['Onboarding', OnboardingSchema, onboarding, { ...onboarding, runningDays: ['funday'] }],
  ['Session', SessionSchema, session, { ...session, source: 'robot' }],
  ['PlanDay', PlanDaySchema, planDay, { ...planDay, sessions: 'none' }],
  ['Plan', PlanSchema, plan, { ...plan, recommendations: 'Sleep' }],
  ['CoachResponse', CoachResponseSchema,
    { understoodRunning: [{ dayOptions: ['mon'], description: 'Easy 5 km' }], painReported: false, plan },
    { understoodRunning: [], plan }],
  ['PlanRecord', PlanRecordSchema, record, { ...record, id: 'one' }],
  ['PlanResponse', PlanResponseSchema, { ...record, remainingCallsToday: 19 }, record],
  ['PlansResponse', PlansResponseSchema, { plans: [record, { ...record, id: 2, weekStart: '2026-11-09' }] }, { plans: [{ ...record, weekStart: undefined }] }],
  ['ApiError', ApiErrorSchema,
    { error: 'validation_error', message: 'Bad', fields: { goal: 'required' }, remainingCallsToday: 3 },
    { error: 'teapot', message: 'Bad' }],
];

describe('shared schemas', () => {
  it.each(cases)('%s accepts a valid sample', (_name, schema, good) => {
    expect(schema.safeParse(good).success).toBe(true);
  });
  it.each(cases)('%s rejects an invalid sample', (_name, schema, _good, bad) => {
    expect(schema.safeParse(bad).success).toBe(false);
  });

  it('Onboarding treats absent optional fields as null', () => {
    const minimal = {
      goal: onboarding.goal, runningLevel: onboarding.runningLevel, crossfitLevel: onboarding.crossfitLevel,
      injuries: '', runningDays: ['mon'], crossfitDays: [],
    };
    const parsed = OnboardingSchema.parse(minimal);
    expect(parsed.existingRunningPlan).toBeNull();
    expect(parsed.pastedPlanWeek).toBeNull();
    expect(parsed.weeklyTraining).toBeNull();
    expect(parsed.targetEvent).toBeNull();
  });
});

// Task 1.2 (coach-plan-week-and-delete): every plan record has a week.
describe('plan week', () => {
  const withoutWeek: Record<string, unknown> = { ...record };
  delete withoutWeek.weekStart;

  it('requires weekStart on a plan record and on a plan response', () => {
    expect(PlanRecordSchema.safeParse(withoutWeek).success).toBe(false);
    expect(PlanResponseSchema.safeParse({ ...withoutWeek, remainingCallsToday: 1 }).success).toBe(false);
    expect(PlanRecordSchema.parse(record).weekStart).toBe('2026-11-02');
  });

  it('refuses a weekStart that is not a YYYY-MM-DD date', () => {
    for (const bad of ['', 'next monday', '2026-11-23T00:00:00Z', '23/11/2026']) expect(PlanRecordSchema.safeParse({ ...record, weekStart: bad }).success, bad).toBe(false);
  });
});

// Task 1.4 (coach-plan-week-and-delete): a plan that is not stored has its own error code.
describe('not_found', () => {
  it('is an accepted error code', () => {
    expect(ApiErrorSchema.safeParse({ error: 'not_found', message: 'There is no such plan.' }).success).toBe(true);
  });
});

// Task 1.1 (coach-plan-quality): the optional movement list on a session. Shapes only; the limits are the server's rules.
describe('movements', () => {
  const movement = { name: 'Goblet squat', sets: 3, reps: '10 each side', timeCap: '8 min', note: 'Scale to your own numbers' };
  const crossfit = { discipline: 'crossfit', description: 'Strength and a short piece', intensity: 'moderate', source: 'coach' };

  it('accepts a movement with only a name, and with every field', () => {
    expect(MovementSchema.safeParse({ name: 'Air squat' }).success).toBe(true);
    expect(MovementSchema.safeParse(movement).success).toBe(true);
  });

  it('refuses a movement whose fields have the wrong type', () => {
    for (const bad of [{}, { name: 5 }, { name: 'x', sets: '3' }, { name: 'x', reps: 10 }, { name: 'x', timeCap: 12 }, { name: 'x', note: null }]) {
      expect(MovementSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it('keeps the movements of a session in their order @spec(crossfit-movements/a-crossfit-session-can-list-movements/a-valid-movement-list-is-accepted)', () => {
    const list = [{ name: 'Thruster' }, movement, { name: 'Row', timeCap: '5 min' }];
    const parsed = SessionSchema.parse({ ...crossfit, movements: list });
    expect(parsed.movements).toEqual(list);
  });

  it('parses a session saved before this change, without the field @spec(crossfit-movements/a-crossfit-session-can-list-movements/an-old-plan-still-loads)', () => {
    const parsed = SessionSchema.parse(session);
    expect(parsed).toEqual(session);
    expect(parsed).not.toHaveProperty('movements');
    expect(PlanRecordSchema.parse(record).plan.days[0]!.sessions[0]).toEqual(session);
  });

  it('refuses a movements field that is not a list of movements', () => {
    expect(SessionSchema.safeParse({ ...crossfit, movements: 'squats' }).success).toBe(false);
    expect(SessionSchema.safeParse({ ...crossfit, movements: [{ sets: 3 }] }).success).toBe(false);
  });
});

// Task 1.4 (coach-plan-history): the list the server returns.
describe('PlansResponse', () => {
  it('accepts an empty list, refuses a missing list and a record without its week', () => {
    expect(PlansResponseSchema.safeParse({ plans: [] }).success).toBe(true);
    expect(PlansResponseSchema.safeParse({}).success).toBe(false);
    expect(PlansResponseSchema.safeParse(null).success).toBe(false);
    expect(PlansResponseSchema.safeParse({ plans: [{ id: 1, plan, onboarding, createdAt: record.createdAt }] }).success).toBe(false);
  });
});
