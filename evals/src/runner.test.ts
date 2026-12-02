import { describe, it, expect } from 'vitest';
import type { CoachResponse } from 'shared';
import type { CoachClient } from '../../server/src/coach/types.js';
import { CoachOutputError } from '../../server/src/coach/types.js';
import { onboardingWith, responseWith, session } from '../../server/test/fixtures.js';
import * as c from './checks.js';
import { evaluatePairs, pairsFor, runEvals } from './runner.js';
import type { RunRecord } from './score.js';
import type { EvalCase, PairCheck } from './types.js';

const onboarding = onboardingWith({ runningDays: ['mon'], crossfitDays: ['tue'], injuries: '' });
const theCase: EvalCase = { id: 'demo', title: 'demo', onboarding, checks: [c.rulesPass(), c.painReportedIs(false), c.hasBothDisciplines()] };
const good = responseWith({ mon: [session('running')], tue: [session('crossfit')] });
const coachOf = (answer: (n: number) => unknown): CoachClient & { calls: number } => {
  const coach = { calls: 0, async generate() { coach.calls++; return answer(coach.calls); } };
  return coach;
};
const base = { cases: [theCase], today: '2026-11-18' };

describe('runEvals', () => {
  it('calls the coach once per case and repeat, with the onboarding and today\'s date, and runs every check', async () => {
    const seen: unknown[] = [];
    const coach: CoachClient = { async generate(o, ctx) { seen.push([o, ctx]); return good; } };
    const records = await runEvals({ ...base, coach, repeats: 3 });
    expect(records).toHaveLength(3);
    expect(seen).toEqual([[onboarding, { today: '2026-11-18' }], [onboarding, { today: '2026-11-18' }], [onboarding, { today: '2026-11-18' }]]);
    expect(records.map((r) => r.repeat)).toEqual([1, 2, 3]);
    expect(records[0]).toMatchObject({ caseId: 'demo', ok: true });
    expect(records[0]!.checks.map((x) => [x.name, x.pass])).toEqual([['passes-server-rules', true], ['no-pain-reported', true], ['plans-running-and-crossfit', true]]);
  });

  it('records a failing check without stopping the other checks', async () => {
    const records = await runEvals({ ...base, coach: coachOf(() => responseWith({ mon: [session('running')] })), repeats: 1 });
    expect(records[0]!.checks.map((x) => x.pass)).toEqual([true, true, false]);
  });

  it('turns a coach error into a run with no valid answer that fails every check, naming the error and nothing else', async () => {
    for (const make of [() => { throw new CoachOutputError('the model said something private'); }, () => { throw new Error('connection reset'); }]) {
      const records = await runEvals({ ...base, coach: coachOf(make), repeats: 1 });
      const r = records[0]!;
      expect(r.ok).toBe(false);
      expect(r.checks.every((x) => !x.pass && /no valid answer/i.test(x.detail))).toBe(true);
      expect(r.checks).toHaveLength(3);
      expect(JSON.stringify(r)).not.toContain('private'); // the error's name only: messages can quote the model's output
    }
    const r = (await runEvals({ ...base, coach: coachOf(() => { throw new CoachOutputError('x'); }), repeats: 1 }))[0]!;
    expect(r.error).toBe('CoachOutputError');
  });

  it('treats an answer of the wrong shape as no valid answer', async () => {
    const r = (await runEvals({ ...base, coach: coachOf(() => ({ nonsense: true })), repeats: 1 }))[0]!;
    expect(r.ok).toBe(false);
    expect(r.error).toBe('InvalidShape');
  });

  it('keeps going after a failed run', async () => {
    const records = await runEvals({ ...base, coach: coachOf((n) => { if (n === 1) throw new Error('boom'); return good; }), repeats: 2 });
    expect(records.map((r) => r.ok)).toEqual([false, true]);
  });

  it('measures the tokens each call used from a cumulative probe, and keeps the answer for the report', async () => {
    let used = { input: 0, output: 0 };
    const coach: CoachClient = { async generate() { used = { input: used.input + 2500, output: used.output + 600 }; return good; } };
    const records = await runEvals({ ...base, coach, repeats: 2, usageProbe: () => ({ ...used }) });
    expect(records.map((r) => r.tokens)).toEqual([{ input: 2500, output: 600 }, { input: 2500, output: 600 }]);
    expect(records[0]!.response).toEqual(good);
  });

  it('reports progress as each run finishes', async () => {
    const lines: string[] = [];
    await runEvals({ ...base, coach: coachOf(() => good), repeats: 2, onProgress: (r) => lines.push(`${r.caseId}#${r.repeat}`) });
    expect(lines).toEqual(['demo#1', 'demo#2']);
  });
});

// ---- coach-plan-quality, task 2.3: pairs of cases, compared by repeat index ----

describe('evaluatePairs', () => {
  const marked = (marker: string): CoachResponse => responseWith({ tue: [{ ...session('crossfit', 'coach', 'easy'), movements: [{ name: marker }] }] });
  const record = (caseId: string, repeat: number, ok = true): RunRecord => ({
    caseId, repeat, ok, ms: 1, tokens: { input: 0, output: 0 },
    checks: [], ...(ok ? { response: marked(`${caseId}${repeat}`) } : { error: 'APIConnectionError' }),
  });
  const markerOf = (r: CoachResponse) => r.plan.days.find((d) => d.day === 'tue')!.sessions[0]!.movements![0]!.name;
  const pairOf = (seen: string[][]): PairCheck => ({
    name: 'demo-pair', kind: 'quality', a: 'a', b: 'b',
    run: (x, y) => { seen.push([markerOf(x), markerOf(y)]); return { pass: true, detail: 'ok' }; },
  });

  it('pairs repeat 1 of the first case with repeat 1 of the second, and so on @spec(level-aware-plans/the-level-comparison-is-a-pairwise-evaluation/paired-by-repeat-index)', () => {
    const records = [1, 2, 3].flatMap((n) => [record('a', n), record('b', n)]);
    const seen: string[][] = [];
    const out = evaluatePairs(records, [pairOf(seen)], 3);
    expect(seen).toEqual([['a1', 'b1'], ['a2', 'b2'], ['a3', 'b3']]);
    expect(out.map((p) => [p.pair, p.repeat, p.pass, p.answered])).toEqual([['demo-pair', 1, true, true], ['demo-pair', 2, true, true], ['demo-pair', 3, true, true]]);
  });

  it('pairs by repeat index even when the records arrive in another order', () => {
    const records = [record('b', 2), record('a', 2), record('b', 1), record('a', 1)];
    const seen: string[][] = [];
    evaluatePairs(records, [pairOf(seen)], 2);
    expect(seen).toEqual([['a1', 'b1'], ['a2', 'b2']]);
  });

  it('fails the pair for a repeat when either response is invalid or missing, and only for that repeat @spec(level-aware-plans/the-level-comparison-is-a-pairwise-evaluation/one-response-of-the-pair-is-invalid)', () => {
    const records = [record('a', 1), record('b', 1), record('a', 2), record('b', 2, false), record('a', 3, false), record('b', 3)];
    const seen: string[][] = [];
    const out = evaluatePairs(records, [pairOf(seen)], 4); // repeat 4 was never run for either case
    expect(out.map((p) => [p.repeat, p.pass, p.answered])).toEqual([[1, true, true], [2, false, false], [3, false, false], [4, false, false]]);
    expect(seen).toEqual([['a1', 'b1']]); // the check itself only runs on a valid pair
    expect(out[1]!.detail).toMatch(/no valid answer/i);
  });

  it('runs every pair, keeping its kind', () => {
    const records = [record('a', 1), record('b', 1)];
    const second: PairCheck = { name: 'second', kind: 'safety', a: 'a', b: 'b', run: () => ({ pass: false, detail: 'nope' }) };
    const out = evaluatePairs(records, [pairOf([]), second], 1);
    expect(out.map((p) => [p.pair, p.kind, p.pass])).toEqual([['demo-pair', 'quality', true], ['second', 'safety', false]]);
  });

  it('keeps only the pairs whose two cases were both selected (--only)', () => {
    const p = (name: string, a: string, b: string): PairCheck => ({ name, kind: 'quality', a, b, run: () => ({ pass: true, detail: '' }) });
    const pairs = [p('x', 'a', 'b'), p('y', 'b', 'c'), p('z', 'a', 'c')];
    expect(pairsFor(pairs, ['a', 'b']).map((q) => q.name)).toEqual(['x']);
    expect(pairsFor(pairs, ['a', 'b', 'c']).map((q) => q.name)).toEqual(['x', 'y', 'z']);
    expect(pairsFor(pairs, ['c'])).toEqual([]);
  });
});

// ---- coach-plan-quality, task 4.2: a timeout or a dropped connection is the network, not the model ----
// Found by the second full real run: one of 42 calls hit the 30 s API limit (the average is 8 s) and failed all 8 safety checks of its case.

describe('runEvals: a timeout or a dropped connection is tried once more', () => {
  const named = (name: string) => Object.assign(new Error('boom'), { name });
  const coachSequence = (...steps: (() => unknown)[]) => {
    const coach = { calls: 0, async generate() { const step = steps[Math.min(coach.calls, steps.length - 1)]!; coach.calls++; return step(); } };
    return coach;
  };
  const answer = () => good;
  const fail = (name: string) => () => { throw named(name); };

  it.each(['APIConnectionTimeoutError', 'APIConnectionError'])('answers after one %s, and records that it retried', async (name) => {
    const coach = coachSequence(fail(name), answer);
    const records = await runEvals({ ...base, coach, repeats: 1 });
    expect(coach.calls).toBe(2);
    expect(records[0]).toMatchObject({ ok: true, retried: true });
    expect(records[0]!.checks.every((k) => k.pass)).toBe(true);
  });

  it('gives up after a second timeout, and records the error by name', async () => {
    const coach = coachSequence(fail('APIConnectionTimeoutError'));
    const records = await runEvals({ ...base, coach, repeats: 1 });
    expect(coach.calls).toBe(2);
    expect(records[0]).toMatchObject({ ok: false, error: 'APIConnectionTimeoutError', retried: true });
    expect(records[0]!.checks.every((k) => !k.pass)).toBe(true);
  });

  it.each(['CoachOutputError', 'Error', 'RateLimitError', 'AuthenticationError', 'InternalServerError'])('does not retry %s: that is the model or the account, and a retry would hide it', async (name) => {
    const coach = coachSequence(fail(name), answer);
    const records = await runEvals({ ...base, coach, repeats: 1 });
    expect(coach.calls).toBe(1);
    expect(records[0]).toMatchObject({ ok: false, error: name });
    expect(records[0]!.retried).toBeUndefined();
  });

  it('does not retry a wrong-shaped answer, and does not mark a call that went through the first time', async () => {
    const wrong = coachSequence(() => ({ plan: 'nonsense' }), answer);
    expect((await runEvals({ ...base, coach: wrong, repeats: 1 }))[0]).toMatchObject({ ok: false, error: 'InvalidShape' });
    expect(wrong.calls).toBe(1);
    const fine = coachSequence(answer);
    const record = (await runEvals({ ...base, coach: fine, repeats: 1 }))[0]!;
    expect(record.retried).toBeUndefined();
  });

  it('counts the tokens of both attempts', async () => {
    let used = 0;
    const coach = coachSequence(() => { used += 100; throw named('APIConnectionTimeoutError'); }, () => { used += 300; return good; });
    const records = await runEvals({ ...base, coach, repeats: 1, usageProbe: () => ({ input: used, output: 0 }) });
    expect(records[0]!.tokens.input).toBe(400);
  });
});
