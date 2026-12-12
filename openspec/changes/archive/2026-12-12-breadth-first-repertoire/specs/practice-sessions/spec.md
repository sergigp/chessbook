## MODIFIED Requirements

### Requirement: Complete-lines modes
The system SHALL, in `lines-every-time` and `lines-once-per-session` modes, practice a whole line from the start through the next pending move to a leaf or to the repertoire's line depth (whichever comes first; the line never stops before the pending move itself), auto-playing opponent moves and asking every own move along it (due or not), preferring at each branch moves that are pending, then moves leading to pending moves, then the most likely ones.

#### Scenario: Every own move of the line
- **WHEN** only Bc4 of 1.e4 e5 2.Nf3 Nc6 3.Bc4 is due in `lines-every-time`
- **THEN** e4, Nf3 and Bc4 are each asked and graded, and the summary reports 3 practiced

#### Scenario: Alternative changes the line
- **WHEN** the user plays a different own move than the planned one
- **THEN** the line is re-planned from the played move to a leaf or to the line depth

#### Scenario: Retries are asked directly
- **WHEN** a re-queued move comes up
- **THEN** it is asked directly at its position rather than replaying the line

#### Scenario: Line stops at the depth
- **WHEN** the line depth is 2, only e4 of 1.e4 e5 2.Nf3 Nc6 3.Bc4 is due in `lines-every-time`
- **THEN** e4 and Nf3 are asked and the line ends before 3.Bc4

#### Scenario: Pending move past the depth
- **WHEN** the line depth is 2 and only Bc4 of 1.e4 e5 2.Nf3 Nc6 3.Bc4 is due
- **THEN** the line still goes to 3.Bc4 and asks it, and nothing after it
