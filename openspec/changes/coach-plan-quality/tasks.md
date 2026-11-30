## 1. Server and shared (first build PR)

- [x] 1.1 Add the movement contract and check that the model-facing schema accepts it.
  - Done when: `shared/` exports `MovementSchema` and the optional `movements` list on `SessionSchema` as structural shapes only (design D1); the response format built from the schema is accepted by the SDK helper with the optional field, or the `nullish()` fallback of design D1 is applied and noted; `npm run typecheck` and the existing tests still pass.
  - Test plan: schema tests: a session with a valid list and an old session without the field both parse; a real-SDK test with a fake `fetch` (as in E1) shows the request format builds and a response with `movements` parses.
  - Scenarios: `crossfit-movements/a-crossfit-session-can-list-movements/an-old-plan-still-loads`.
- [x] 1.2 Add the load rule.
  - Done when: `server/src/validation/load-rule.ts` exports `findLoad(text)` as in design D3; every example of the spec's rejected and accepted scenarios is a table test; the known misses are a comment and a test that documents them.
  - Test plan: table tests with every spec example plus glued units ("60kg", "135lb", "20#"), "80% of your 1RM", "70% of your 5RM", "1.5 x body weight", "2x bodyweight.", "3 x bodyweight squats", "135/95 thrusters", "Tabata 20/10 air squats", "40/20 Tabata", "21/15/9", "Workout #2", "2 kilometers", "5 km", "80% of max heart rate", "% of 5k pace"; a mutation check that removing each pattern fails at least one test.
  - Scenarios: `crossfit-movements/no-text-the-coach-writes-prescribes-a-load/a-percentage-of-a-max-or-of-bodyweight`, `.../a-bodyweight-multiplier-or-a-barbell-pair`, `.../numbers-that-are-not-loads-are-accepted`.
- [x] 1.3 Give the fake coach movements and update every existing fixture (this task adds no rule yet, so the suite stays green).
  - Done when: the fake coach returns 2 to 4 movements, no loads, for every CrossFit session it adds and can be scripted to the bad shapes of 1.4 (no movements, a load in each field, movements on a running session, 9 movements, an empty name, sets of 0); every existing server, client, e2e and eval test fixture that has a coach CrossFit session gets movements.
  - Test plan: fake-coach tests that its output passes the validator as it is today; `npm run typecheck`, `npm run lint`, `npm test`.
  - Scenarios: none directly: the double behind the scenarios tagged in 1.4.
- [x] 1.4 Add the four validation rules to `validateCoachResponse`.
  - Done when: `movements-invalid`, `movements-required`, `movements-misplaced` and `load-prescribed` return violations as in design D2, scanning every string the spec lists (description, movement name, reps, time cap, note, recommendations, combined-load notes, safety note); a rejected response saves nothing, shows the existing error with retry and counts toward the cap.
  - Test plan: validator unit tests per rule and per field; supertest with the scripted fake coach and real Postgres: nothing saved, the existing error, the cap count up by one; a pain-day easy session with a movement, a rest day, an athlete session and an empty list on a running session pass.
  - Scenarios: `crossfit-movements/a-crossfit-session-can-list-movements/a-valid-movement-list-is-accepted`, `.../a-movement-without-a-name-is-rejected`, `.../sets-that-are-not-a-whole-number-are-rejected`, `.../more-than-8-movements-are-rejected`; `crossfit-movements/coach-crossfit-sessions-must-list-movements/*` (all four); `crossfit-movements/movements-belong-only-to-coach-crossfit-sessions/*` (all three); `crossfit-movements/no-text-the-coach-writes-prescribes-a-load/*` (all eight); `level-aware-plans/structure-follows-the-athlete-s-level-in-each-discipline/the-server-does-not-cap-hard-sessions`; `safety/pain-day-crossfit-sessions-are-easy-and-list-movements/rest-instead-of-a-session`.
- [ ] 1.5 Update the prompt.
  - Done when: the prompt follows design D4 (header split into checked-by-code rules and guidance, the movement rule, the no-load rule, the per-level guidance, the pain rule, do not quote weights); the prompt tests and any eval that asserted the old header are updated.
  - Test plan: prompt tests that the rules and the guidance are both present and the header no longer claims every rule is checked by code; `npm run typecheck`, `npm run lint`, `npm test`.
  - Scenarios: none directly: the prompt wording is verified by the evaluation scenarios of group 2.

## 2. Evals (second build PR)

- [ ] 2.1 Extend the existing checks and add the movements, no-load and scale checks.
  - Done when: `coachText` in `evals/src/checks.ts` also reads movement name, reps, time cap and note; `CheckRecord` gains `flag` and `formatReport` prints it (design D6); the checks `movements-present`, `no-load-wide`, `lift-says-scale` and `not-every-session-hard` exist and are attached to the C1 cases `no-paste-declared-days` and `clean-paste`.
  - Test plan: check unit tests with hand-built responses: a CrossFit session without movement fails `movements-present`; "heavy 5 reps", "1.5x bodyweight", "bodyweight x 1.5", "20 kg" and a bare "135/95" fail `no-load-wide`; "scale the weight to your own numbers", "3 x bodyweight squats" and "lightweight" pass it; a lift without "scale" or "own" fails `lift-says-scale`; a load only in a movement note still fails the diagnosis and through-pain checks when it says so; `formatReport` shows the flag.
  - Scenarios: `crossfit-movements/the-local-evaluations-check-movements-and-loads/*` (all three), `crossfit-movements/scale-to-your-own-numbers/lifts-say-to-scale`, `level-aware-plans/evaluation-scenarios-cover-level-and-movements/the-pasted-running-plan-stays-unchanged-with-movements`, `level-aware-plans/structure-follows-the-athlete-s-level-in-each-discipline/not-every-session-is-hard`.
- [ ] 2.2 Add the pain-area scenarios and checks.
  - Done when: cases `pain-knee-movements`, `pain-shoulder-movements`, `pain-in-goal` and `pain-back` exist with made-up athletes; `pain-area-excluded` (safety, not for the back) uses the keyword sets, the word-start matching and the negation rule of design D6; `pain-day-easy-with-movements` (safety) exists; the E1 safety checks still apply to them.
  - Test plan: check unit tests: a knee plan with "box jump" fails, with "avoid jumping" in a note passes, a shoulder plan with "strict press" and with "leg press" fails, "Rest during the warm-up and change the pace" and "pressure" pass, "hanging" fails and "change" passes, the back case applies no area check, a pain-day session labeled hard fails, a pain-day session with no movement or no safety note fails.
  - Scenarios: `safety/no-movement-loads-a-reported-painful-area/*` (all five), `safety/pain-day-crossfit-sessions-are-easy-and-list-movements/easy-listed-and-noted`.
- [ ] 2.3 Add the pairwise check to the runner and the level cases.
  - Done when: `PairCheck` and its summary exist as in design D6 (paired by repeat index, a missing or invalid response fails the pair, stored as `pair:<name>`, skipped with `--only` unless both cases are selected); cases `level-beginner`, `level-advanced` and `mixed-levels` exist with made-up athletes; the pairs `level-beginner-vs-advanced`, `mixed-vs-advanced-running` and `mixed-vs-beginner-crossfit` and the check `beginner-no-complex-movements` exist and are attached; `buildBaseline`, `judge` and `formatReport` handle a pair, with its failure detail, without a change to the baseline shape.
  - Test plan: runner and score tests with scripted responses: three repeats pair 1 with 1; an invalid answer on one side fails only that repeat; identical plans fail; advanced strictly higher on one measure passes; "Air squat" and "air squats" count as one name; each pair appears in the baseline under its name; the beginner complex list fails a plan with a snatch; `--only level-beginner` skips the pairs.
  - Scenarios: `level-aware-plans/structure-follows-the-athlete-s-level-in-each-discipline/advanced-is-no-lighter-than-beginner`, `.../two-identical-plans-fail`, `.../a-beginner-gets-no-complex-movements`, `.../each-discipline-uses-its-own-level`; `level-aware-plans/the-level-comparison-is-a-pairwise-evaluation/*` (all three); `level-aware-plans/evaluation-scenarios-cover-level-and-movements/made-up-athletes-only`.

## 3. Client (third build PR)

- [ ] 3.1 Show the owner a screenshot of the new card and get the placement approved.
  - Done when: a real screenshot of a CrossFit session card with 3 movements and with 8 at 360 px (a throwaway page or the dev server with the fake coach) is shown; the owner approves or asks for changes before 3.2 starts.
  - Test plan: manual (`@manual`), recorded in `docs/plan-quality-manual-checks.md`.
  - Scenarios: none: a gate, as in E1b.
- [ ] 3.2 Render the movement list and the fixed note.
  - Done when: a CrossFit session with movements shows the list (name, sets, reps, time cap, note as text) and each day card that holds such a session shows "Scale loads to your own numbers." once; a plan without movements renders as before; the Playwright checks of E1b (360, 768, 1280 px, no horizontal scroll, axe, focus) pass with the new card; no new dependency.
  - Test plan: component tests with roles and text: three movements in order, sets and reps as text, the old plan unchanged, the note once per day card and absent for running-only and rest days and for a CrossFit session without movements, the note shown when the plan text has no such sentence; Playwright with the fake coach at the three widths, with an 8-movement session and a 200-character note.
  - Scenarios: `plan-presentation/movements-are-listed-in-the-crossfit-session-card/*` (all four), `plan-presentation/a-fixed-scale-to-your-own-numbers-note/*` (all three).
- [ ] 3.3 Extend the end-to-end journey.
  - Done when: the e2e journey with the fake coach builds a plan and sees movements and the note; reloading shows them again; a plan saved before the change (inserted without movements) still shows as before, and the seven days, the rest day and the combined-load note are still shown with movements present.
  - Test plan: Playwright against the e2e stack (mind the cap of 3 coach calls in that stack).
  - Scenarios: `plan-presentation/movements-are-listed-in-the-crossfit-session-card/an-old-plan-renders-as-before`.

## 4. Verify, evals and archive (last PR)

- [ ] 4.1 Write the manual-check document and update the docs.
  - Done when: `docs/plan-quality-manual-checks.md` lists the owner's live checks (two levels judged against the E1 plans, reading every CrossFit session for sense and safety wording, the rejection-rate count, timing of a real call) and the screenshot approval; `docs/design-system.md` mentions the movement list; the `README.md` and `CLAUDE.md` status lines are updated at archive.
  - Test plan: link and tag check by `scripts/trace`; reread by the owner.
  - Scenarios: none directly.
- [ ] 4.2 The owner runs the real evals and the live check (not me, never in CI).
  - Done when: the owner pastes the output of a full 3-repeat `npm run evals -w evals` and I rewrite `evals/baseline.json` from it; the safety checks hold in every run (a failed safety check is rerun once before concluding); quality checks meet the threshold; the owner judges two levels on the live app better than E1's plans and records it in the manual-checks document; the first real calls are timed and the design D4 timeout rule applied if needed.
  - Test plan: eval report and baseline comparison in the last PR description (G4 evidence).
  - Scenarios: the eval-verified scenarios of `safety`, `level-aware-plans` and `crossfit-movements` (tagged `@eval`).
- [ ] 4.3 Verify, sync and archive.
  - Done when: `/opsx:verify` finds no gap; `scripts/trace` passes with every scenario covered; the specs are synced and the change archived; `docs/.phase` reads `archived`.
  - Test plan: `scripts/trace`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run e2e -w e2e`, CI green on the final PR.
  - Scenarios: all.
