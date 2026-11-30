## Why

The first live check of E1 showed that CrossFit days say only "strength focus plus short metcon", which an athlete cannot train from, and that intermediate and advanced athletes get plans that differ in distance but not in structure. The PRD gives this to epic E1c (item S7). Brief: `docs/epics/E1c-plan-quality.md` (passed G0, PR #46). PRD: §7.1 (E1c), S7, risks R1, R6 and R12.

## What Changes

- A CrossFit session the coach adds lists concrete movements (an optional `movements` list: name, sets, reps, time cap, note). Old saved plans have none and still load and render; no migration.
- The server rejects a response in which a coach CrossFit session has no movements, in which any coach text prescribes a load (kg, lb, pood, a percentage of a max, a bodyweight multiplier), or in which a running or athlete session carries movements. Rejected attempts count toward the daily cap as today.
- The prompt gains per-level rules based on CrossFit's own scaling guidance (simple movements and fewer hard sessions for beginners, more complex movements and variety for advanced), checked by local evals, not by code.
- When pain is reported for a body area, the coach adds no movement that loads that area; pain-day sessions are easy and still list movements.
- The plan view shows the movements as a short list in the CrossFit session card, plus a fixed "scale to your own numbers" note that does not depend on the model.
- The eval set gains checks (movements present, no load, pain-area exclusion) and a pairwise level comparison; `evals/baseline.json` is rewritten at G4.

No existing scenario changes its meaning: every capability change is an added requirement, and the E1 scenarios (seven days, a rest day, the combined-load note, pasted sessions unchanged, the daily cap, plan history) keep passing with the movements present.

## Capabilities

### New Capabilities
- `crossfit-movements`: the movement list contract, the rules that coach CrossFit sessions have movements and that no coach text prescribes a load, and the scale-to-yourself rule.
- `level-aware-plans`: per-level structure rules for the coach, verified by evals and the owner's reading.

### Modified Capabilities
- `safety`: adds the pain-area movement exclusion and the pain-day session rule.
- `plan-presentation`: adds the movement list and the fixed scale-to-yourself note to the CrossFit session card, and requires old plans to render as before.

## Non-goals

Loads, percentages and weights; weekly spacing between running and CrossFit and numeric hard-day caps validated in code (later, with the load model, E3); matching what the athlete's box programs (PRD R12, E8); Garmin data (E2); week-to-week progression; manual editing of movements; new onboarding fields; any restyle beyond the movement list and the note; changes to how stored plans are read.

## Impact

`shared/` (`SessionSchema` and its types), `server/src/coach/prompt.ts` and the fake coach, `server/src/validation/coach-response.ts`, the client CrossFit session card, `evals/` (scenarios, checks, one pairwise check kind in the runner, `baseline.json`), the e2e journey and the docs. No database migration, no new endpoint, no new dependency. More output tokens per plan, so a little more cost and time per call (measured at the first real run).
