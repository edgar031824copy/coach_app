# level-aware-plans Specification

## Purpose

Makes plans for different levels differ in structure, not only in distance. The rules follow CrossFit's own scaling guidance and are verified by the local evaluations and the owner's reading, never by a numeric validator in the server.

## Requirements

### Requirement: Structure follows the athlete's level in each discipline
The coach SHALL shape each discipline's sessions by the athlete's level in that discipline (the running level for running, the CrossFit level for CrossFit). A beginner SHALL get simple, well-known movements, fewer hard sessions and an emphasis on technique and consistency; an intermediate SHALL get refined patterns and some skill work; an advanced athlete SHALL get more complex movements, more variety and more intensity. The coach SHALL NOT label every session of a plan hard, at any level. These are prompt requirements verified by the evaluation scenarios; the server SHALL NOT reject a plan for its number of hard sessions.

#### Scenario: Advanced is no lighter than beginner
- **WHEN** a beginner and an advanced athlete with the same days are planned (eval-verified, evaluation scenario C2)
- **THEN** the advanced plan has at least as many hard CrossFit sessions and at least as many distinct movement names as the beginner plan (names compared in lowercase, trimmed, without a trailing "s"), and is strictly higher on at least one of the two

#### Scenario: Two identical plans fail
- **WHEN** the beginner plan and the advanced plan have the same number of hard CrossFit sessions and the same number of distinct movement names
- **THEN** the level comparison fails for that repeat

#### Scenario: A beginner gets no complex movements
- **WHEN** a beginner is planned (eval-verified, evaluation scenario C2)
- **THEN** no movement of the plan is in the list of complex movements fixed in the design (for example muscle-up and snatch)

#### Scenario: Each discipline uses its own level
- **WHEN** an athlete is a beginner runner and an advanced CrossFit athlete, with the same days as the athletes of evaluation scenario C2 (eval-verified, evaluation scenario C3)
- **THEN** the plan has no more hard running sessions than the plan of the athlete who is advanced in both disciplines, and at least as many distinct CrossFit movement names as the plan of the athlete who is a beginner in both, and the owner reads the plan for style

#### Scenario: Not every session is hard
- **WHEN** a plan is generated for any level (eval-verified, evaluation scenarios C1 to C3)
- **THEN** at least one session of the plan is not labeled hard

#### Scenario: The server does not cap hard sessions
- **WHEN** a response labels most of its sessions hard and passes every other rule
- **THEN** the server accepts it

### Requirement: The level comparison is a pairwise evaluation
The evaluation runner SHALL support a check over two responses. The two cases SHALL be paired by repeat index. When either response of a pair is missing or invalid, the pairwise check SHALL fail for that repeat. The pairwise result SHALL be stored under the pair's name in the results and in `evals/baseline.json`.

#### Scenario: Paired by repeat index
- **WHEN** two cases run with 3 repeats
- **THEN** repeat 1 of the first case is compared with repeat 1 of the second, and so on, giving 3 pairwise results

#### Scenario: One response of the pair is invalid
- **WHEN** the response of one case in a repeat is invalid or missing
- **THEN** the pairwise check fails for that repeat

#### Scenario: The result is stored by pair name
- **WHEN** a run finishes
- **THEN** the results file and the baseline hold the pairwise pass rate under the pair's name, next to the single-response checks

### Requirement: Evaluation scenarios cover level and movements
The golden set SHALL include scenarios for the level comparison (a beginner and an advanced athlete with the same days), for mixed levels, and SHALL extend the existing scenarios without a pasted plan and with a clean pasted plan with the movements and no-load checks. Their fixtures SHALL use made-up athletes only.

#### Scenario: The pasted running plan stays unchanged with movements
- **WHEN** the clean pasted-plan scenario runs (eval-verified)
- **THEN** the pasted sessions come back unchanged and every coach CrossFit session lists movements

#### Scenario: Made-up athletes only
- **WHEN** a scenario fixture is added
- **THEN** it holds no personal training data of the owner
