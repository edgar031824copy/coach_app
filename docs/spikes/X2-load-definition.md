# Spike X2: load definition

**Status:** Done (analysis complete; owner reviews and approves)
**Date:** 2026-12-09
**Decides:** the first definition of per-session and daily combined load for E3, and how a CrossFit session is represented. Feeds the evaluation scenarios and the fields E2 stores.

## Question

What one number says how hard running and CrossFit together hit the athlete, computable from what Garmin gives us, and how should a CrossFit session be represented?

## Method

Twelve months of the owner's own history, pulled through the official Personal API (X1) into a local file outside the repository by `scripts/garmin-pull-history.mjs`: 301 activities (175 `hiit`, 126 `running`), 366 days of sleep and daily summaries, 348 days of HRV. The owner records every CrossFit session as the `hiit` type. This note holds aggregates only: no sessions, paces, heart rates or training pattern of the owner (CLAUDE.md learnings).

Candidate session loads compared:

| Name | Definition |
|---|---|
| garmin | Garmin's own `activityTrainingLoad` |
| zone score | sum over HR zones of zone number times minutes in that zone (Edwards' method) |
| duration | minutes |
| TE x duration | larger of aerobic and anaerobic training effect times minutes |

Two checks: (1) are the sports comparable per minute, and do the candidates agree per session? (2) does the daily load predict next-morning recovery (HRV against its baseline, Body Battery at wake, resting HR, sleep score)?

## Findings

1. **Garmin's load exists only from late July 2026.** It is filled for 0 of the first 5 months of sessions, 4 of 25 in July, and every session since August. The reason is unknown (device or firmware change?). A load model that relies on it has no history to replay (PRD §8.3, §10) and would break its own series in July.
2. **Zone score and duration cover the whole year.** Time in HR zones is filled for 99% of CrossFit sessions and almost all runs; duration and average HR for 100%.
3. **Heart rate alone understates CrossFit.** Per minute, Garmin's load rates a CrossFit session 1.46 times a run; the plain zone score rates it 0.78 times. The two disagree on which sport is harder. CrossFit sessions have a high anaerobic training effect (median about 2.9) while runs mostly have none, so the anaerobic work shows in Garmin's number and not in heart rate. This is the risk R12 describes, now measured.
4. **A small anaerobic adjustment closes most of that gap.** Multiplying the zone score by `(1 + 0.2 x anaerobic training effect)` raises its rank agreement with Garmin's load from 0.85 to 0.91 for CrossFit and from 0.71 to 0.90 for running (sessions with both, n = 68 and 48), and moves the CrossFit-to-run ratio from 0.78 to 1.22 (Garmin: 1.46, adjusted score on the same months: 1.24). The factor 0.2 is a proposal 🔶; 0.3 scored marginally higher and the differences are small.
5. **Duration alone is a poor guide for CrossFit.** For CrossFit sessions, rank agreement between Garmin's load and duration is 0.09 (zone score: 0.85). Sessions have similar lengths but very different intensity.
6. **Recovery does not pick a winner.** With about 330 days of data (noise of about 0.1), the 3-day load before a morning correlates with Body Battery at wake by -0.20 to -0.21 and with sleep score by -0.17 to -0.18, for every candidate; HRV against baseline and resting HR show about 0 to 0.1. The candidates differ by 0.03 or less. Body Battery is partly built from activity by Garmin itself, so it is weak independent evidence. One athlete's data cannot validate a load model; it can only rule out nonsense.
7. **CrossFit movement-level data is not usable.** The exercise-set records mostly carry the category `UNKNOWN`; loads lifted are absent. A CrossFit session is therefore represented by duration, time in zones and anaerobic training effect, never by movements or weights.
8. **Days with two sessions are common** (about a quarter of training days), so daily load is the sum of the day's sessions.
9. **Rate limiting exists.** 10 of 748 calls were throttled and succeeded on retry (0 failures). E2 should pause briefly between calls and back off on 429.

## Proposed definition for E3 (a first version, tunable)

- **Session load** = zone score x (1 + 0.2 x anaerobic training effect), with a missing anaerobic effect counted as 0. It is computed from per-activity data that exists for the whole history, so past days can be replayed, and it needs no Garmin load value.
- **Daily load** = sum of the day's session loads; rest days are 0.
- **Combined load over time:** acute (last 3 to 7 days) against chronic (last 28 days), the usual ratio; E3 decides the windows and the threshold rule (PRD §7.1).
- **Garmin's load as a check, not an input:** where present (since August 2026) keep it beside ours and watch drift; a large drift is a reason to retune the factor.
- **CrossFit representation:** a session of type `hiit` with duration, zone minutes and anaerobic effect; its movements stay informational (E1c plan text), not part of load.

## Limits and what this does not prove

- One athlete, one watch, one year; the factor 0.2 is fitted to Garmin's own number, which is itself a model, not ground truth.
- Recovery signals are weak, so the claim "this load predicts how the athlete will feel" is not supported by this data; it is the test PRD §10 plans (rated suggestions against the threshold rule).
- Perceived effort (how the session felt) is not in Garmin's data; a quick rating at check-in (E8 or E4) could be added later and would likely help more than any further formula tuning.

## Consequences for other work

- **E2 stores** per activity: start time, type, duration, distance, average and maximum heart rate, `hrTimeInZone_1` to `_5`, aerobic and anaerobic training effect, Garmin load (nullable), calories and body-battery difference; and per day: sleep duration and score, HRV with its baseline, resting heart rate, Body Battery at wake, stress average. Location, names and profile fields stay out (X1).
- **E3** implements the definition above with tests on synthetic sessions, and replays the owner's history offline.
- **Evaluation scenarios (E4)** can draw load profiles from the replay.
- **ADR:** none written. The definition is a tunable first version, not a structural choice. If the owner wants it frozen before E3, it can become an ADR.

## Reproducing

The analysis scripts were throwaway and are not in the repository. The pull script is `scripts/garmin-pull-history.mjs` (output must be outside the repository).
