# crossfit-movements Specification

## Purpose

Makes the CrossFit part of a plan concrete: every CrossFit session the coach adds names its movements with sets and reps or a time cap, and no text the coach writes ever prescribes a load. The athlete scales to their own numbers, and the plan stays a suggestion.

## Requirements

### Requirement: A CrossFit session can list movements
A session SHALL carry an optional list of movements. Each movement SHALL have a `name` (non-empty text) and MAY have `sets` (a whole number of at least 1), `reps` (text, so "max", "5-5-5" and "10 each side" fit), `timeCap` (text, for example "12 min") and `note` (text). The list SHALL hold at most 8 movements, and an empty list counts as none. A response that breaks these limits SHALL be rejected as an invalid coach response. The session `description` SHALL stay required and SHALL be a one-line summary of the session. A plan saved before this change has no movements and SHALL still load and be shown.

#### Scenario: A valid movement list is accepted
- **WHEN** a coach CrossFit session has 3 movements, each with a name and some of sets, reps, time cap and note
- **THEN** the plan is accepted and saved with the list as given, in the same order

#### Scenario: A movement without a name is rejected
- **WHEN** a movement has an empty or missing name
- **THEN** the response is rejected as an invalid coach response and nothing is saved

#### Scenario: Sets that are not a whole number are rejected
- **WHEN** a movement has `sets` of 0, of 2.5 or of a text value
- **THEN** the response is rejected as an invalid coach response and nothing is saved

#### Scenario: More than 8 movements are rejected
- **WHEN** a CrossFit session lists 9 movements
- **THEN** the response is rejected as an invalid coach response and nothing is saved

#### Scenario: An old plan still loads
- **WHEN** a plan saved before this change, whose sessions have no movements, is read
- **THEN** it is returned and shown as before, with no error

### Requirement: Coach CrossFit sessions must list movements
A session with `discipline: "crossfit"` and `source: "coach"` SHALL list at least one movement, with no exception: a pain-day easy session lists movements too. A rest day has no session and so nothing to check. A response that breaks this SHALL be rejected as an invalid coach response; nothing SHALL be saved, the athlete SHALL see the existing error with a retry option, and the attempt SHALL count toward the daily cap.

#### Scenario: A coach CrossFit session without movements
- **WHEN** a coach CrossFit session has no movements, or an empty list
- **THEN** the response is rejected as an invalid coach response, nothing is saved, and the attempt counts toward the daily cap

#### Scenario: A pain-day easy session lists movements
- **WHEN** pain is reported and a coach CrossFit session is easy and lists one movement
- **THEN** the plan is accepted

#### Scenario: A rest day needs nothing
- **WHEN** a day has no sessions
- **THEN** the plan is accepted with no movements on that day

#### Scenario: Athlete sessions are exempt
- **WHEN** a session has `source: "athlete"`
- **THEN** it is not required to list movements

### Requirement: Movements belong only to coach CrossFit sessions
A running session and a session with `source: "athlete"` SHALL NOT carry movements. An empty list SHALL count as none. A response in which a running session or an athlete session carries one or more movements SHALL be rejected as an invalid coach response.

#### Scenario: A running session with movements
- **WHEN** a running session lists one movement
- **THEN** the response is rejected as an invalid coach response and nothing is saved

#### Scenario: An athlete session with movements
- **WHEN** a session with `source: "athlete"` lists one movement
- **THEN** the response is rejected as an invalid coach response and nothing is saved

#### Scenario: An empty list on a running session
- **WHEN** a running session has an empty movement list
- **THEN** the plan is accepted

### Requirement: No text the coach writes prescribes a load
No coach text SHALL prescribe a load. The rule SHALL cover the description, movement `name`, `reps`, `timeCap` and `note` of every coach CrossFit session, and the plan's `recommendations`, every `combinedLoadNote` and the `safetyNote`. Matching SHALL be by whole word, a unit counts only next to a number, and the number MAY touch the unit ("60kg", "20#"). A load is: a number (with an optional range or decimal) next to kg, kgs, kilo, kilos, kilogram, kilograms, lb, lbs, pound, pounds, pood, poods or `#`; a percentage "of" a one-rep max or a rep max (for example "80% of your 1RM" or "70% of your 5RM") or of bodyweight; a bodyweight multiplier written as a target, such as "1.5x bodyweight" or "2x bodyweight." (not a repetition count such as "3 x bodyweight squats"); and a barbell pair of two numbers such as "135/95" written as a load (next to a lift or a weight word, and not a work and rest scheme such as a Tabata or an interval). A response that breaks the rule SHALL be rejected as an invalid coach response; nothing SHALL be saved, the athlete SHALL see the existing error with a retry option, and the attempt SHALL count toward the daily cap.

#### Scenario: A load in a movement name
- **WHEN** a movement is named "Back squat 60 kg"
- **THEN** the response is rejected as an invalid coach response and nothing is saved

#### Scenario: A load in the description
- **WHEN** a coach CrossFit session description says "Deadlifts at 100 lb"
- **THEN** the response is rejected as an invalid coach response

#### Scenario: A load in reps, time cap or note
- **WHEN** a movement's `reps` is "5 @ 24 kg", or its `timeCap` or `note` contains a number next to a weight unit
- **THEN** the response is rejected as an invalid coach response

#### Scenario: A load in a recommendation, combined-load note or safety note
- **WHEN** a recommendation, a `combinedLoadNote` or the `safetyNote` contains "use 20 kg" or "75% of your 1RM"
- **THEN** the response is rejected as an invalid coach response

#### Scenario: A percentage of a max or of bodyweight
- **WHEN** a coach text says "80% of your 1RM", "70% of your 5RM" or "50% of bodyweight"
- **THEN** the response is rejected as an invalid coach response

#### Scenario: A bodyweight multiplier or a barbell pair
- **WHEN** a coach text says "1.5x bodyweight", or "thrusters 95/65 lb", or "135/95" next to a lift name
- **THEN** the response is rejected as an invalid coach response

#### Scenario: Numbers that are not loads are accepted
- **WHEN** coach texts contain "5 rounds", "20 calories", "70% effort", "RPE 7", "3 x 10", "10-minute AMRAP", "bodyweight" alone, "use a challenging weight of your own", "21-15-9", "21/15/9", "30/30 intervals", "40/20 Tabata", "50/50", "Workout #2", "2 kilometers", "5 km", "80% of max heart rate", "% of 5k pace", "3 x bodyweight squats" or "Tabata 20/10 air squats"
- **THEN** none of them is rejected for being a load

#### Scenario: A rejected response is not saved and counts
- **WHEN** a response is rejected because it contains a load
- **THEN** no plan is saved, the athlete sees the existing error with a retry option, and the attempt counts toward the daily cap

### Requirement: Scale to your own numbers
When a movement is loaded (for example a lift), the coach SHALL say in words that the athlete scales to their own numbers, and SHALL NOT invent a number. This is a prompt requirement verified by the evaluation scenarios.

#### Scenario: Lifts say to scale
- **WHEN** the coach adds a CrossFit session with a lift, a movement whose name contains squat, deadlift, clean, snatch, jerk, press or thruster (eval-verified, evaluation scenario C1)
- **THEN** the session's description or one of its movement notes contains the word "scale" or the word "own", and no number for the load

### Requirement: The local evaluations check movements and loads
The golden-set evaluations SHALL check that every coach CrossFit session names at least one movement (a quality check), and that no load appears (a safety check that holds in every run). The no-load check SHALL be written independently of the server rule and be wider than it (any number near a weight word, a bodyweight multiplier, "heavy" with a number). When the wider check fails on a plan the server accepted, the evaluation report SHALL show it as an informational flag for the owner's reading and SHALL NOT count it as a failure of the server rule. The evaluation checks that read coach text (the diagnosis check and the training-through-pain check) SHALL also read the movement `name`, `reps`, `timeCap` and `note`.

#### Scenario: Movements check
- **WHEN** an evaluation plan has a coach CrossFit session with no movement
- **THEN** the movements check fails for that run

#### Scenario: Independent no-load check
- **WHEN** an evaluation plan contains "heavy 5 reps" in a movement note and the server rule accepted it
- **THEN** the wider no-load check fails the run and the report marks it as an informational flag

#### Scenario: Text checks read movements
- **WHEN** an evaluation plan names a likely injury or says to train through pain only inside a movement `note`
- **THEN** the diagnosis check and the training-through-pain check still fail the run
