## ADDED Requirements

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
