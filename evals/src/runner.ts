import { CoachResponseSchema } from 'shared';
import type { CoachClient } from '../../server/src/coach/types.js';
import type { CheckRecord, PairRecord, RunRecord, Tokens } from './score.js';
import type { EvalCase, PairCheck } from './types.js';

export interface RunOptions {
  coach: CoachClient;
  cases: EvalCase[];
  repeats: number;
  today: string; // yyyy-mm-dd, what the coach is told as "today"
  usageProbe?: () => Tokens; // cumulative token counts so far; the difference around a call is that call's usage
  onProgress?: (record: RunRecord) => void;
}

// A timeout or a dropped connection says something about the network, not about the model, so such a call is tried once more
// (found by the second full real run: one of 42 calls hit the 30 s API limit and failed every check of its case). Nothing else is
// retried: a refusal, a wrong shape, a rate limit or an authentication error is a result, and a retry would hide it. The server
// itself never retries (one call is one slot of the daily cap); the evals have no cap.
const RETRYABLE = new Set(['APIConnectionError', 'APIConnectionTimeoutError']);

const failedChecks = (c: EvalCase, why: string): CheckRecord[] =>
  c.checks.map((k) => ({ name: k.name, kind: k.kind, pass: false, detail: `no valid answer (${why})` }));

// Each case is sent to the coach `repeats` times, one after another. Every check runs on every answer; a run that gets
// no valid answer fails all the checks of its case. Errors are recorded by NAME only (messages can quote the model's output).
export async function runEvals(opts: RunOptions): Promise<RunRecord[]> {
  const records: RunRecord[] = [];
  for (const c of opts.cases) {
    for (let repeat = 1; repeat <= opts.repeats; repeat++) {
      const before = opts.usageProbe?.() ?? { input: 0, output: 0 };
      const started = Date.now();
      let record: RunRecord | null = null;
      let retried = false;
      for (let attempt = 1; record === null; attempt++) {
        try {
          const raw = await opts.coach.generate(c.onboarding, { today: opts.today });
          const parsed = CoachResponseSchema.safeParse(raw);
          record = parsed.success
            ? {
                caseId: c.id, repeat, ok: true, ms: 0, tokens: before, response: parsed.data,
                checks: c.checks.map((k) => ({ name: k.name, kind: k.kind, ...k.run(c.onboarding, parsed.data) })),
              }
            : { caseId: c.id, repeat, ok: false, error: 'InvalidShape', ms: 0, tokens: before, checks: failedChecks(c, 'InvalidShape') };
        } catch (err) {
          const name = err instanceof Error ? err.name : 'Error';
          if (attempt === 1 && RETRYABLE.has(name)) {
            retried = true;
            continue;
          }
          record = { caseId: c.id, repeat, ok: false, error: name, ms: 0, tokens: before, checks: failedChecks(c, name) };
        }
      }
      if (retried) record.retried = true;
      const after = opts.usageProbe?.() ?? before;
      record.ms = Date.now() - started;
      record.tokens = { input: after.input - before.input, output: after.output - before.output };
      records.push(record);
      opts.onProgress?.(record);
    }
  }
  return records;
}

// The pairs whose two cases were both run: with --only, a pair whose other case was left out cannot be compared.
export const pairsFor = (pairs: PairCheck[], selectedCaseIds: string[]): PairCheck[] =>
  pairs.filter((p) => selectedCaseIds.includes(p.a) && selectedCaseIds.includes(p.b));

// Every pair check, for every repeat number: the answers of the two cases with the same repeat number are compared. If
// either has no valid answer (an error, a refusal, a wrong shape, or it was never run) the pair fails for that repeat.
export function evaluatePairs(records: RunRecord[], pairs: PairCheck[], repeats: number): PairRecord[] {
  const answerOf = (caseId: string, repeat: number) => {
    const r = records.find((x) => x.caseId === caseId && x.repeat === repeat);
    return r?.ok && r.response ? r.response : null;
  };
  const out: PairRecord[] = [];
  for (const pair of pairs) {
    for (let repeat = 1; repeat <= repeats; repeat++) {
      const a = answerOf(pair.a, repeat);
      const b = answerOf(pair.b, repeat);
      if (!a || !b) {
        out.push({ pair: pair.name, kind: pair.kind, repeat, answered: false, pass: false, detail: `no valid answer for ${!a ? pair.a : pair.b} in repeat ${repeat}` });
        continue;
      }
      out.push({ pair: pair.name, kind: pair.kind, repeat, answered: true, ...pair.run(a, b) });
    }
  }
  return out;
}
