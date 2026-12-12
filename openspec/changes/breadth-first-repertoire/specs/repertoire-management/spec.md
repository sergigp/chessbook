## MODIFIED Requirements

### Requirement: Repertoire shape
The system SHALL represent a repertoire with an id (1-64 chars), a name (trimmed, 1-80 chars), a side (`white` or `black`), an optional own coverage threshold (greater than 0 and at most 0.1), an optional own line depth (integer 1-60 moves) and an ISO creation timestamp.

#### Scenario: Name is trimmed
- **WHEN** a repertoire is created with name `"  Gambits  "`
- **THEN** it is stored and returned with name `"Gambits"`

#### Scenario: Threshold absent means global
- **WHEN** a repertoire has no own coverage threshold
- **THEN** the global `coverageThreshold` setting is used for all its analyses

#### Scenario: Line depth absent means global
- **WHEN** a repertoire has no own line depth
- **THEN** the global `lineDepth` setting is used for all its analyses, autofill, practice plans and game reviews

### Requirement: Update repertoire endpoint
The system SHALL expose `PATCH /api/repertoires/:id` with optional `name`, optional `coverageThreshold` (number in (0, 0.1] or `null`) and optional `lineDepth` (integer 1-60 or `null`), applying only the fields present, where `null` removes the repertoire's own value so the global setting applies; it SHALL answer 200 with the updated repertoire (`id`, `name`, `side`, and `coverageThreshold` / `lineDepth` only when the repertoire has its own).

#### Scenario: Rename and set threshold
- **WHEN** `PATCH /api/repertoires/white-1` with `{ "name": "Main", "coverageThreshold": 0.005 }`
- **THEN** the response is 200 with the new name and threshold, and both are persisted

#### Scenario: Reset threshold
- **WHEN** the body is `{ "coverageThreshold": null }` on a repertoire with an own threshold
- **THEN** the returned and stored repertoire has no `coverageThreshold`

#### Scenario: Set and reset line depth
- **WHEN** the body is `{ "lineDepth": 7 }`, then `{ "lineDepth": null }`
- **THEN** the first response has `lineDepth: 7` and the repertoire's analyses use 7; after the second the response has no `lineDepth` and the global setting applies

#### Scenario: Unknown repertoire
- **WHEN** the id does not exist
- **THEN** the response is 404 with `{ "error": "Repertoire <id> not found" }`

#### Scenario: Invalid threshold
- **WHEN** `coverageThreshold` is 0, negative or above 0.1
- **THEN** the response is 400

#### Scenario: Invalid line depth
- **WHEN** `lineDepth` is 0, 61 or 7.5
- **THEN** the response is 400

### Requirement: Repertoire overview endpoint
The system SHALL expose `GET /api/repertoires/:id/overview` returning `id`, `name`, `side`, effective `threshold`, `ownThreshold` (only when the repertoire has its own coverage threshold), effective `lineDepth`, `ownLineDepth` (only when the repertoire has its own line depth), `coverage` (omitted when incomplete), `mastery`, `savedCount`, `autofilledCount`, `dueCount`, `nextDueAt` (optional), `biggestGap` (optional), `stats` (optional) and `updating`.

#### Scenario: Overview of a line
- **WHEN** the overview of a white repertoire holding 1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.d3 is requested with explorer data cached
- **THEN** `savedCount` is 4, `autofilledCount` 0, `dueCount` 4, `threshold` is 1/150, `ownThreshold` is absent, `lineDepth` is 10, `ownLineDepth` is absent and `biggestGap` is the position after 1.e4 c5 with its SAN line and opening name

#### Scenario: Own threshold equal to the global one
- **WHEN** the repertoire's own coverage threshold is 1/150 and the global setting is 1/150
- **THEN** both `threshold` and `ownThreshold` are 1/150

#### Scenario: Own line depth
- **WHEN** the repertoire's own line depth is 5 and the global setting is 10
- **THEN** `lineDepth` and `ownLineDepth` are 5

#### Scenario: Unknown repertoire
- **WHEN** the id does not exist
- **THEN** the response is 404

### Requirement: Incidence walk
The system SHALL walk the repertoire from the start position against band explorer data for the user's rating band: at an own-turn position the incidence is split evenly across the enabled own moves (disabled own moves count as absent); at an opponent-turn position each explorer reply m reaches its child with incidence × P(m), P(m) being its share of games. A position is needed when the incidence of the path reaching it is at least the threshold and that path has fewer than 2 × line depth plies (with depth 10, White's 10th and Black's 10th move are still needed, the 11th are not). Stored moves past the depth are still walked, so their incidence is known, but they never make a gap. Walking stops after 120 plies.

#### Scenario: Stored replies outside explorer
- **WHEN** a stored opponent reply is not listed by the explorer
- **THEN** it is still walked with incidence 0 and does not change coverage

#### Scenario: Position past the line depth
- **WHEN** a white repertoire with line depth 2 holds 1.e4 e5 2.Nf3 and the reply 2…Nc6 is frequent
- **THEN** the position after 2…Nc6 (White's 3rd move) is not a gap and the gaps endpoint does not list it

#### Scenario: Last move within the depth
- **WHEN** a black repertoire with line depth 2 holds 1.e4 e5 and the reply 2.Nf3 is frequent
- **THEN** the position after 2.Nf3 (Black's 2nd move) is a gap

### Requirement: Coverage formula
The system SHALL compute coverage (clamped to 0..1) as: own position = mean coverage of its enabled own moves' children; needed own position without an enabled own move = 0; opponent position = Σ P(m)·(needed(child) ? cov(child) : 1) plus the share of games not listed; a position reached after 2 × line depth plies or more has coverage 1. Coverage is undefined when any reached opponent position within the line depth lacks explorer data.

#### Scenario: Answering a gap never lowers coverage
- **WHEN** a move is added at a gap
- **THEN** the repertoire's coverage does not decrease

#### Scenario: Incomplete analysis
- **WHEN** an opponent-turn position reached has no explorer data available
- **THEN** coverage is undefined

#### Scenario: Lowering the line depth never lowers coverage
- **WHEN** the effective line depth goes from 15 to 7 with the same moves
- **THEN** the coverage does not decrease

### Requirement: Coverage memoisation
The system SHALL cache a complete analysis per repertoire keyed by a version derived from the stored moves (position, move, own/opponent flag, disabled flag), the effective threshold, the effective line depth, the rating band and the winning threshold, and reuse it while that version is unchanged, without consulting the explorer. Analyses cached before the line depth existed are discarded on upgrade.

#### Scenario: Reuse
- **WHEN** summaries are computed once with explorer data and then again with an empty explorer cache and no change to the repertoire
- **THEN** the second call returns the same coverage

#### Scenario: Invalidation
- **WHEN** a move is added, removed, enabled/disabled, or the threshold, line depth or rating band changes
- **THEN** the analysis is recomputed

### Requirement: Repertoire overview screen
The web app SHALL show at `/repertoires/:id` the coverage percentage with its threshold and line depth ("Covers the positions you reach in at least 1 in N games, up to move M.", without ", up to move M" when the depth is No limit) and biggest gap, the mastery percentage, the stats (or "Calculating…"), and up to 8 biggest gaps linking to the builder at each gap; it SHALL poll the overview and gaps every 2 s while `updating`.

#### Scenario: Build entry point
- **WHEN** the user clicks "Start building" / "Continue building (N saved)"
- **THEN** the builder opens at the biggest gap's line

#### Scenario: Unknown repertoire
- **WHEN** the overview request fails
- **THEN** a "Repertoire not found" state with a "Back to home" action is shown

#### Scenario: Learning entry point
- **WHEN** the repertoire has saved moves and none are due
- **THEN** "Continue learning" opens practice of all its moves; with due moves it opens practice of due moves

#### Scenario: Coverage note with the line depth
- **WHEN** the overview has threshold 1/150 and line depth 10
- **THEN** the note reads "Covers the positions you reach in at least 1 in 150 games, up to move 10."

### Requirement: Repertoire settings screen
The web app SHALL provide at `/repertoires/:id/settings` a name field that saves on Enter or blur (blank names rejected), a coverage depth picker (global setting, presets 1 in 150/200/300/400/600/1000, or a read-only custom value), a line depth picker (global setting, presets 5/7/10/12/15 moves and No limit, or a read-only custom value), import/export links, and a danger zone with remove-autofilled, trim and delete actions, each confirmed in a dialog. Each picker shows "Use my global setting" selected only when the repertoire has no own value; otherwise the preset or custom value of its own value is selected, even when it equals the global setting.

#### Scenario: Reset to global depth
- **WHEN** the user selects "Use my global setting"
- **THEN** the repertoire's threshold is reset with `coverageThreshold: null`

#### Scenario: Own threshold equal to the global one
- **WHEN** the repertoire has its own threshold 1/150 and the global setting is 1/150
- **THEN** the "Standard" (1 in 150) preset is selected, not "Use my global setting"

#### Scenario: Line depth override
- **WHEN** the user selects "7 moves" in the line depth picker, then "Use my global setting"
- **THEN** `lineDepth: 7` is sent, then `lineDepth: null`

#### Scenario: Delete confirmed
- **WHEN** the user confirms "Delete repertoire"
- **THEN** the repertoire is deleted, a "Deleted <name>" toast is shown and the app navigates home
