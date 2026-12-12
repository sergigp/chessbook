## MODIFIED Requirements

### Requirement: Settings fields and defaults
The system SHALL keep exactly one settings record with these fields and defaults: `rating` 1500, `ratingSystem`
`lichess`, `timeControl` `blitz`, `coverageThreshold` 1/150, `lineDepth` 10, `practiceMode` `individual`,
`dailyGoal` 10, `pauseAfterMove` `never`, `sound` true, `animation` `normal`, `onboarded` false, and no
`lichessUsername` or `chesscomUsername`.

#### Scenario: Fresh install
- **WHEN** no settings have ever been saved and a client calls `GET /api/settings`
- **THEN** the response is 200 with the default values above and without username fields

#### Scenario: Partially stored settings
- **WHEN** only some fields are stored
- **THEN** reading settings returns the stored values merged over the defaults

#### Scenario: Settings saved before line depth existed
- **WHEN** settings were stored without `lineDepth`
- **THEN** reading settings returns `lineDepth` 10

### Requirement: Numeric settings ranges
The system MUST accept `rating` only as an integer 400–3200, `dailyGoal` only as an integer 1–500,
`coverageThreshold` only as a number greater than 0 and at most 0.1 and `lineDepth` only as an integer 1–60.

#### Scenario: Out of range rating
- **WHEN** a client sends `PATCH /api/settings` with `{"rating": 9000}`
- **THEN** the response is 400 and nothing is stored

#### Scenario: Zero daily goal
- **WHEN** a client patches `dailyGoal` to 0
- **THEN** the response is 400

#### Scenario: Line depth out of range
- **WHEN** a client patches `lineDepth` to 0, 61 or 7.5
- **THEN** the response is 400 and nothing is stored

### Requirement: Settings screen
The system SHALL provide a Settings screen at `/settings` (breadcrumb "Settings") with sections Your rating,
Coverage depth, Line depth, Winning lines, Practice, Board, Online accounts and Reset all learning; every control
saves its change immediately without a Save button.

#### Scenario: Change daily goal
- **WHEN** the user presses + on the daily goal stepper showing 10
- **THEN** `dailyGoal` 11 is saved

#### Scenario: Stepper limits
- **WHEN** the daily goal is 1 or 500
- **THEN** the decrease or increase button respectively is disabled

## ADDED Requirements

### Requirement: Line depth presets
The system SHALL offer the line depth as a "Line depth" choice of presets "5 moves", "7 moves", "10 moves",
"12 moves", "15 moves" and "No limit" (stored as 60); choosing one saves `lineDepth`. A stored depth that matches no
preset is shown as a selected, non-selectable "Custom — N moves" option.

#### Scenario: Pick a preset
- **WHEN** the user selects "7 moves"
- **THEN** `lineDepth` 7 is saved

#### Scenario: No limit
- **WHEN** the user selects "No limit"
- **THEN** `lineDepth` 60 is saved

#### Scenario: Custom depth
- **WHEN** the stored depth is 8
- **THEN** a "Custom — 8 moves" option is shown selected and clicking it does nothing
