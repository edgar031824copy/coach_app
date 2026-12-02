# plan-presentation Specification

## Purpose
Defines how a saved plan is shown: a summary, one card per day in week order, labels that tell sessions apart without relying on color, and the safety note first when the plan has one. It changes presentation only, not the plan's content.

## Requirements

### Requirement: Summary of the week
The plan view SHALL show a summary with the number of running sessions, the number of CrossFit sessions, and the number of rest days, counted from the plan's own sessions and days, and SHALL show "Week N of your running plan" when the pasted-plan week is known. It SHALL also show the week the plan is for as "Week of 23 Nov" (the Monday's day and a three-letter English month name: Jan, Feb, Mar, Apr, May, Jun, Jul, Aug, Sep, Oct, Nov, Dec) and the day it was made as "Made 26 Nov" (in the athlete's own calendar), for every plan.

#### Scenario: Counts match the plan
- **WHEN** a plan has 3 running sessions, 5 CrossFit sessions and 1 rest day
- **THEN** the summary shows "3 runs", "5 CrossFit" and "1 rest day" (the number, then the singular "run" or "rest day" when it is 1 and "runs" or "rest days" otherwise, and always "CrossFit")

#### Scenario: Two sessions on a day count twice
- **WHEN** one day has a running and a CrossFit session
- **THEN** both sessions are counted and the day is not counted as a rest day

#### Scenario: Week label
- **WHEN** the saved onboarding has a pasted-plan week of 3
- **THEN** "Week 3 of your running plan" is shown, and with a null week no such label is shown

#### Scenario: Week and date made are shown
- **WHEN** a plan whose week starts on 2026-11-23 was made on 26 November 2026
- **THEN** the summary shows "Week of 23 Nov" and "Made 26 Nov"

#### Scenario: Shown without a pasted plan
- **WHEN** the saved onboarding has no pasted plan
- **THEN** "Week of …" and "Made …" are shown and no "of your running plan" label is shown

#### Scenario: Both week labels with a pasted plan
- **WHEN** the saved onboarding has a pasted-plan week of 3 and the plan's week starts on 2026-11-23
- **THEN** "Week 3 of your running plan" and "Week of 23 Nov" are both shown

#### Scenario: Date made is in the athlete's calendar
- **WHEN** a plan was saved at 23:30 UTC on 26 November 2026 and the athlete's time zone is two hours ahead of UTC
- **THEN** the summary shows "Made 27 Nov"

#### Scenario: Month names have three letters
- **WHEN** a plan's week starts on 2026-09-07
- **THEN** the summary shows "Week of 7 Sep"

### Requirement: One card per day, in week order
The plan view SHALL show seven day cards from Monday to Sunday whatever order the plan stores them in, each with the day's name as a heading. A day with no sessions SHALL show "Rest day" in a visibly quieter style, and a day's combined-load note SHALL appear inside that day's card.

#### Scenario: Days in week order
- **WHEN** the plan stores its days in a different order
- **THEN** the cards appear Monday to Sunday

#### Scenario: Rest day
- **WHEN** a day has no sessions
- **THEN** its card shows "Rest day" and no session

#### Scenario: Combined-load note stays with its day
- **WHEN** a day has a combined-load note
- **THEN** the note appears inside that day's card

### Requirement: Sessions are identified by text
Each session SHALL show its discipline as text ("Running" or "CrossFit"), its description, and its intensity as text, with an icon as an extra cue only. Sessions with `source: "athlete"` SHALL carry the label "from your plan", and each recommendation SHALL carry the label "coach suggestion". Long descriptions SHALL wrap and never be cut off.

#### Scenario: Discipline and intensity are text
- **WHEN** a session is shown
- **THEN** its discipline and intensity appear as text, not only as a color or an icon

#### Scenario: Athlete sessions and suggestions are labeled
- **WHEN** a plan has an athlete session and a recommendation
- **THEN** the session is labeled "from your plan" and the recommendation "coach suggestion", and the athlete's session text is shown exactly as saved

#### Scenario: Long text is not cut off
- **WHEN** a session description is 400 characters long and the plan is shown at 360 pixels wide
- **THEN** the whole text is in the page, the card is not wider than the screen, and no part of the text is clipped

### Requirement: The safety note comes first
When the plan has a safety note the plan view SHALL show it before the summary and the day cards, as a note with an icon and text, in a style at least as prominent as a day card. When the plan has none, no safety note SHALL be shown.

#### Scenario: Note first
- **WHEN** the plan has a safety note
- **THEN** the note precedes the summary and every day card in the page order, has `role="note"` and the name "Safety note", shows a warning icon and its text, its text is at least as large as a day card's text, and its text-on-background pair in the tokens has a contrast ratio at least that of the day card's pair

#### Scenario: Only the athlete's sessions
- **WHEN** a plan has only sessions with `source: "athlete"` and no recommendations
- **THEN** every session is labeled "from your plan" and no suggestions list is shown

#### Scenario: Suggestions without a pasted plan
- **WHEN** a plan has recommendations and the saved onboarding has no pasted plan
- **THEN** the suggestions list "Coach suggestions" is shown with each item labeled "coach suggestion"

#### Scenario: No note without a note
- **WHEN** the plan's safety note is null
- **THEN** no safety note element is shown

### Requirement: Movements are listed in the CrossFit session card
A CrossFit session that has movements SHALL show them as a list inside its session card, in the saved order, each with its name and, when present, its sets, reps, time cap and note as text. A session with no movements (an old plan) SHALL be shown exactly as before. The list SHALL wrap and never be cut off, the card SHALL never be wider than the screen, and a list of 8 movements SHALL stay readable at 360 pixels wide.

#### Scenario: Movements shown in order
- **WHEN** a CrossFit session has 3 movements
- **THEN** its card lists the 3 movements in the saved order, each with its name and its sets, reps, time cap and note when it has them

#### Scenario: Sets and reps read as text
- **WHEN** a movement has 3 sets and "10 each side" reps
- **THEN** the card shows both as text (for example "3 sets", "10 each side")

#### Scenario: An old plan renders as before
- **WHEN** a plan whose sessions have no movements is shown
- **THEN** every session card shows what it showed before this change and no empty list or placeholder appears

#### Scenario: Eight movements at 360 pixels
- **WHEN** a CrossFit session with 8 movements, one with a 200-character note, is shown at 360 pixels wide
- **THEN** every movement and the whole note are in the page, there is no horizontal scroll and no text is clipped

### Requirement: A fixed scale-to-your-own-numbers note
Each day card that holds a CrossFit session with movements SHALL show once, near that session, the fixed text "Scale loads to your own numbers." The note SHALL NOT come from the model and SHALL NOT be shown for a day with no CrossFit session that has movements.

#### Scenario: The note appears with movements
- **WHEN** a day card holds a CrossFit session with movements
- **THEN** the card shows "Scale loads to your own numbers." once

#### Scenario: The note does not depend on the plan text
- **WHEN** the coach's own texts contain no such sentence
- **THEN** the note is still shown

#### Scenario: No note without movements
- **WHEN** a day card has only a running session, a rest day, or a CrossFit session with no movements
- **THEN** the note is not shown
