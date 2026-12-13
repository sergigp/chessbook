# repertoire-management Specification

## Purpose
Repertoires are named, single-colour collections of opening moves. This capability covers creating, listing, renaming, re-thresholding and deleting repertoires, the default repertoires seeded on startup, and the read-only views that summarise a repertoire: coverage, gaps, mastery, due counts and quality stats, both over the HTTP API and in the web repertoire screens.

## Requirements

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

### Requirement: Default repertoires on startup
The system SHALL, when the server starts and no repertoire exists at all, create "White openings" (white) and "Black openings" (black), in that order.

#### Scenario: Empty database
- **WHEN** the server starts with no repertoires
- **THEN** "White openings" and "Black openings" exist afterwards

#### Scenario: Existing repertoires
- **WHEN** the server starts and at least one repertoire exists
- **THEN** no repertoire is created

#### Scenario: All repertoires deleted
- **WHEN** the user deleted every repertoire and the server restarts
- **THEN** the two default repertoires are created again

### Requirement: Create repertoire endpoint
The system SHALL expose `POST /api/repertoires` with body `{ name, side }`, generating a new id and the current time as `createdAt`, and answering 201 with the created repertoire.

#### Scenario: Create
- **WHEN** `POST /api/repertoires` with `{ "name": "Gambits", "side": "white" }`
- **THEN** the response is 201 with `{ id, name: "Gambits", side: "white", createdAt }`
- **AND** the repertoire appears in the list

#### Scenario: Invalid side
- **WHEN** the body has `side: "green"`, an empty/blank name, or a name longer than 80 characters
- **THEN** the response is 400 and nothing is created

### Requirement: List repertoire summaries endpoint
The system SHALL expose `GET /api/repertoires` returning every repertoire ordered by creation time (then id), each with `id`, `name`, `side`, `coverage` (0..1, omitted when the analysis is incomplete), `mastery` (0..1), `savedCount` and `dueCount`.

#### Scenario: Summaries
- **WHEN** a white repertoire with a 4-own-move line and an empty black repertoire exist and explorer data is cached
- **THEN** the white summary has `savedCount: 4`, `dueCount: 4`, `mastery: 0` and a coverage value
- **AND** the empty black summary has `savedCount: 0` and a small non-zero coverage (replies to rare first moves count as covered)

#### Scenario: Coverage unknown
- **WHEN** explorer data needed for a repertoire's analysis is not cached
- **THEN** that summary omits `coverage` and the missing positions are fetched in the background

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

### Requirement: Delete repertoire endpoint
The system SHALL expose `DELETE /api/repertoires/:id`, answering 204 and removing the repertoire together with its moves, notes, practice cards and review history, and cached coverage; games linked to it are kept but unlinked.

#### Scenario: Delete
- **WHEN** `DELETE /api/repertoires/white-1` on an existing repertoire
- **THEN** the response is 204 and only the other repertoires remain

#### Scenario: Unknown repertoire
- **WHEN** the id does not exist
- **THEN** the response is 404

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

### Requirement: Updating flag
The system SHALL report `updating: true` in the overview while the coverage analysis is incomplete, or while any explorer or engine-evaluation fetch is still pending in the background.

#### Scenario: Data missing from cache
- **WHEN** the overview is requested and explorer data for reached positions is not cached
- **THEN** `updating` is true, `coverage` and `stats` are omitted, and the missing band-explorer and masters positions are queued for background fetching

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
The system SHALL cache a complete analysis per repertoire keyed by a version derived from the stored moves (position, move, own/opponent flag, disabled flag), the effective threshold, the effective line depth, the rating band and the winning threshold, and reuse it while that version is unchanged, without consulting the explorer. A cached analysis SHALL be recomputed when an engine evaluation has since been stored for a position it walked without one, or when the stored evaluation of a position it walked has since been replaced so that the position now ends its line where it did not, or no longer does where it did. Analyses cached before the line depth existed are discarded on upgrade.

#### Scenario: Reuse
- **WHEN** summaries are computed once with explorer data and then again with an empty explorer cache and no change to the repertoire
- **THEN** the second call returns the same coverage

#### Scenario: Invalidation
- **WHEN** a move is added, removed, enabled/disabled, or the threshold, line depth, rating band or winning threshold changes
- **THEN** the analysis is recomputed

#### Scenario: Evaluation arrives
- **WHEN** a gap position had no engine evaluation when the analysis was cached and a winning evaluation for it is stored afterwards
- **THEN** the next analysis no longer lists that gap

#### Scenario: Evaluation replaced with a winning one
- **WHEN** a gap position had a stored evaluation below the winning threshold when the analysis was cached and `POST /api/positions/evaluation` then stores a winning evaluation for it
- **THEN** the next `GET /api/repertoires/:id/gaps` no longer lists that gap

#### Scenario: Evaluation replaced with a non-winning one
- **WHEN** a needed own-turn position without an own move ended its line when the analysis was cached and its stored evaluation is then replaced by one below the winning threshold
- **THEN** the next analysis lists that position as a gap again

### Requirement: Gaps endpoint
The system SHALL expose `GET /api/repertoires/:id/gaps?limit=N` (N integer 1-500, default 20) returning the biggest gaps first: needed own-turn positions with no enabled own move, each with `epd`, `line` (highest-incidence path, UCI), `sanLine`, `incidence` (summed over paths, capped at 1) and optional `openingName`. Ties are ordered by shorter line.

#### Scenario: Two biggest gaps
- **WHEN** `GET /api/repertoires/white-1/gaps?limit=2` on the 1.e4 e5 line
- **THEN** the gaps after 1.e4 c5 (with "Sicilian Defense") and 1.e4 e6 are returned in that order

#### Scenario: Invalid limit
- **WHEN** `limit` is 0 or above 500
- **THEN** the response is 400

#### Scenario: Unknown repertoire
- **WHEN** the id does not exist
- **THEN** the response is 404

### Requirement: Mastery and due counts
The system SHALL compute, over enabled own moves: `savedCount` = their number; `dueCount` = those with no practice card or a card due now or earlier; `nextDueAt` = earliest future due date; `mastery` = Σ incidence × card mastery / Σ incidence (an unweighted mean when no incidence is known, 0 when there are no moves), where a move without a reviewed card has mastery 0. `autofilledCount` counts every stored move with source `autofill`.

#### Scenario: Weighted mastery
- **WHEN** two of four own moves have reviewed cards, one due in the future and one overdue
- **THEN** mastery is the incidence-weighted mean of their recall, `dueCount` is 3 and `nextDueAt` is the future date

### Requirement: Repertoire stats
The system SHALL compute stats from cached data only over reachable enabled own moves with band explorer data, each 0-100 and incidence-weighted: effectiveness = peer score, soundness = 1 − eval loss/300 cp (floored at 0), learnability = mean of band popularity and masters share; `total` is their sum (out of 300). A component with no data is 0; stats are omitted when no move has explorer data. Missing masters data and evaluations are queued for background fetching.

#### Scenario: Partial data
- **WHEN** band data is cached but no evaluations are known
- **THEN** soundness is 0, the other stats are computed, and the evaluations are prefetched

### Requirement: Repertoire tree endpoint
The system SHALL expose `GET /api/repertoires/:id/tree` returning the stored moves as a tree from the start position, each node with `uci`, `san`, `epdAfter`, `mine`, `disabled`, `incidence` (optional), `mastery` (own moves only), `due` (enabled own moves), `gap` (position after it is a gap) and `children`, children sorted by incidence descending (unknown last). A position reached again by transposition is expanded only at its first occurrence.

#### Scenario: Transposition
- **WHEN** the repertoire holds 1.Nf3 Nf6 2.c4 e6 and 1.c4 Nf6 2.Nf3
- **THEN** both roots have incidence 0.5 and the later occurrence of the shared position has no children

#### Scenario: Unknown repertoire
- **WHEN** the id does not exist
- **THEN** the response is 404

### Requirement: Repertoire list in the web app
The web app SHALL list repertoires White first then Black (each group in server order) in the Home repertoire rows
and the Openings switcher, and SHALL poll the list every 4 s while any repertoire's coverage is unknown, for at most 2
minutes without a change in the list.

#### Scenario: Not started
- **WHEN** a repertoire has no saved moves
- **THEN** its Home row shows "Not started" and "Coverage 0%"

#### Scenario: Coverage never arrives
- **WHEN** a repertoire's coverage stays unknown and the list does not change for 2 minutes
- **THEN** the list stops polling

#### Scenario: List changes after polling stopped
- **WHEN** polling stopped and a later fetch returns a different list with coverage still unknown
- **THEN** polling every 4 s resumes for up to another 2 minutes without change

### Requirement: Add repertoire dialog
The web app SHALL let the user add a repertoire from the "Add a repertoire" button of the Openings header or of the
"No repertoires yet" state: a dialog asks a name (1-80 characters after trimming) and a side (White/Black, default
White); "Create and start building" (or Enter) creates it, closes the dialog and opens its builder; a failure shows
an error toast.

#### Scenario: Create and build
- **WHEN** the user enters "Sicilian Najdorf", picks Black and confirms
- **THEN** the repertoire is created and `/openings/<id>/build` opens at the start position

#### Scenario: Blank name
- **WHEN** the name is empty or only spaces
- **THEN** the create button is disabled

### Requirement: Repertoire overview screen
The web app SHALL show at `/openings/:id` three tiles: Coverage (percentage, "Updating…" while `updating`, the note
"Positions you reach in at least 1 in N games, to move M." without ", to move M" for No limit, and "Start building" /
"Continue building" to the builder at the biggest gap), Mastered (percentage, its note and "Practice N due" or
"Practice all") and Saved moves (count, "Open the tree"); it SHALL poll the overview and gaps every 2 s while
`updating`.

#### Scenario: Build entry point
- **WHEN** the user clicks "Start building" (no saved move) or "Continue building"
- **THEN** the builder opens at the biggest gap's line

#### Scenario: Unknown repertoire
- **WHEN** the overview request fails
- **THEN** a "Repertoire not found" state with a "Back to home" action is shown

#### Scenario: Learning entry point
- **WHEN** the repertoire has 54 due moves
- **THEN** "Practice 54 due" opens `/openings/<id>/practice`; with moves saved and none due "Practice all" opens
  `/openings/<id>/practice?all=true`; with no saved move the tile says "Save some moves first."

#### Scenario: Coverage note with the line depth
- **WHEN** the overview has threshold 1/150 and line depth 10
- **THEN** the note reads "Positions you reach in at least 1 in 150 games, to move 10."

### Requirement: Repertoire settings screen
The web app SHALL provide at `/openings/:id/settings`, reached from the overview's "Repertoire settings" link, a name
field that saves on Enter or blur (blank names rejected), a "Coverage depth" select (Use my global setting, presets 1
in 150/200/300/400/600/1000, or a disabled custom value), a "Line depth" select (Use my global setting, 5/7/10/12/15
moves and No limit, or a disabled custom value), import/export links, and a danger zone with remove-autofilled, trim
and delete actions, each confirmed in a dialog. Each select shows "Use my global setting" only when the repertoire
has no own value; otherwise its own value's preset or custom option, even when it equals the global setting.

#### Scenario: Reset to global depth
- **WHEN** the user selects "Use my global setting" in the coverage depth select
- **THEN** the repertoire's threshold is reset with `coverageThreshold: null`

#### Scenario: Own threshold equal to the global one
- **WHEN** the repertoire has its own threshold 1/150 and the global setting is 1/150
- **THEN** the "Standard · 1 in 150 games" option is selected, not "Use my global setting"

#### Scenario: Line depth override
- **WHEN** the user selects "7 moves" in the line depth select, then "Use my global setting"
- **THEN** `lineDepth: 7` is sent, then `lineDepth: null`

#### Scenario: Delete confirmed
- **WHEN** the user confirms "Delete repertoire"
- **THEN** the repertoire is deleted, a "Deleted <name>" toast is shown and the app navigates home

### Requirement: Repertoire browse tree
The web app SHALL show at `/openings/:id/tree` the board beside the whole saved repertoire as a collapsible move tree
in which a row is a chain of single-reply moves and a fork nests its replies one level deeper.

#### Scenario: Default expansion
- **WHEN** the tree is shown with the "All lines" filter
- **THEN** forks nested less than 3 levels deep start expanded, deeper ones collapsed, and each caret toggles its fork

#### Scenario: Move labels
- **WHEN** a row starts with a Black move
- **THEN** it is labelled `N…san`; White moves inside a row are labelled `N.san` and other Black moves plain SAN

#### Scenario: Move markers
- **WHEN** a move is mine
- **THEN** it shows a single status dot named by its status (new when unpractised or mastery 0, weak below 50%,
  learning below 85%, mastered otherwise) and no other mark; a gap reads "Needs an answer"; a row shows its first
  move's incidence; a legend names Mastered, Learning, Weak and New

#### Scenario: Old browse URL
- **WHEN** the user opens `/repertoires/r1/browse`
- **THEN** the URL becomes `/openings/r1/tree` and the tree of `r1` is shown

#### Scenario: Tree fails to load
- **WHEN** the tree request fails
- **THEN** "Could not load this repertoire" is shown with the error and a "Try again" action that loads it again

### Requirement: Browse filters
The web app SHALL offer "All lines", "Gaps (n)" and "Due (n)" filters, where gaps count gap nodes and due counts due
moves that are mine, and a filter keeps matching nodes with all their ancestors fully expanded.

#### Scenario: Gaps filter
- **WHEN** the Gaps filter is selected
- **THEN** only gap nodes and their ancestors are shown

#### Scenario: Empty result
- **WHEN** no node matches
- **THEN** an empty state is shown ("Nothing saved yet" with a "Start building" action for All lines; "No gaps in
  your saved lines" / "Nothing due" otherwise)

### Requirement: Tree move selection
Clicking a move in the tree SHALL select it (URL `?line=<comma-separated UCI>`), mark it current, show the position
after it on the read-only board, oriented to the repertoire's side, with the move highlighted, and describe it in a
panel: "<move> · <status> · reached in X% of games", and for my move "N replies covered, M without an answer". The
panel SHALL offer "Practice line", "Build from here" and "Trim branch…".

#### Scenario: Nothing selected
- **WHEN** no `line` is given, or it is not a path of the tree
- **THEN** the board shows the start position and the panel says "Select a move to see its position, practise it or
  trim it."

#### Scenario: Select a move
- **WHEN** the user clicks `1…c5` in a White repertoire holding `1.e4 c5 2.Nc3`
- **THEN** the URL gets `line=e2e4,c7c5`, the board shows the position after `1…c5` from White's side, "Build from
  here" links to `/openings/<id>/build?line=e2e4,c7c5` and "Practice line" to
  `/openings/<id>/practice?all=true&line=e2e4,c7c5`

#### Scenario: Selected own move
- **WHEN** the selected `3.Bf4` is learning, reached in 27% of games, with 7 replies of which 1 is a gap
- **THEN** the panel reads "3.Bf4 · learning · reached in 27% of games" and "6 replies covered, 1 without an answer"

#### Scenario: Selected opponent move
- **WHEN** the selected `2…Bf5` is a gap reached in 3.3% of games, or `1…d5` is an answered reply reached in 56%
- **THEN** the panel reads "2…Bf5 · needs an answer · reached in 3.3% of games", or "1…d5 · opponent's move ·
  reached in 56% of games"

#### Scenario: Nothing to practise
- **WHEN** no move of mine is on the selected line or after it
- **THEN** "Practice line" is not offered

### Requirement: Trim a branch from the tree
"Trim branch…" SHALL open a confirmation titled "Trim <move label>?" with "Cancel", "Trim and rebuild" and "Trim".
Confirming SHALL remove the move and every move no longer reachable (transpositions kept), with their practice
history, and toast "Removed <san>" or "Removed <san> and N moves after it". Only a single-move trim can be undone.

#### Scenario: Confirmation wording
- **WHEN** saved moves follow the selected move
- **THEN** the confirmation says it removes the move "and up to N moves after it", with their practice history, and
  "This cannot be undone."; with none following it names only the move and its practice history

#### Scenario: Trim a branch
- **WHEN** the user trims `1…c5` from `1.e4 e5 2.Nf3` + `1.e4 c5 2.Nc3` and confirms "Trim"
- **THEN** `1…c5` and `2.Nc3` are removed, the toast reads "Removed c5 and 1 move after it" with no Undo, and the
  tree shows only `1.e4 e5 2.Nf3` with `1.e4` selected

#### Scenario: Trim and rebuild
- **WHEN** the user trims `1…c5` and confirms "Trim and rebuild"
- **THEN** the branch is removed and the builder opens at `/openings/<id>/build?line=e2e4`

#### Scenario: Undo a single-move trim
- **WHEN** the trimmed move had nothing saved after it and the user clicks "Undo" in the toast
- **THEN** the move is back in the tree

#### Scenario: Cancel
- **WHEN** the user cancels the confirmation
- **THEN** nothing is removed

#### Scenario: Trim fails
- **WHEN** the removal request fails
- **THEN** a toast shows the error and the tree still holds the move

### Requirement: Winning positions end a line
The system SHALL treat a position walked by the coverage analysis as the end of its line when its stored engine evaluation gives the repertoire side at least the winning threshold (centipawns ≥ threshold × 100 from that side's point of view; a mate for that side always counts, a mate against it never does). At such a position and every position walked after it: no gap is recorded, and the position counts as fully covered (coverage 1) in the coverage formula; incidence is still recorded for stored moves after it, and opponent replies after it are walked only when stored. Only stored evaluations are used: a position without one is analysed as before, and its evaluation is queued for background computation; while such an evaluation is being computed the overview reports `updating: true`.

#### Scenario: Winning gap
- **WHEN** the 1.e4 e5 repertoire is analysed and the position after 1.e4 c5 has a stored evaluation of +2.0 for White with winning threshold 1.5
- **THEN** `GET /api/repertoires/:id/gaps` does not list the position after 1.e4 c5 and lists the position after 1.e4 e6 first

#### Scenario: Below the threshold
- **WHEN** the position after 1.e4 c5 has a stored evaluation of +1.4 for White with winning threshold 1.5
- **THEN** it is still listed as a gap

#### Scenario: Winning for the other side
- **WHEN** a black repertoire's gap position has a stored evaluation of +2.0 for White
- **THEN** it is still listed as a gap

#### Scenario: Unknown evaluation
- **WHEN** a gap position has no stored evaluation
- **THEN** it is listed as a gap and its evaluation is queued for background computation

#### Scenario: Coverage of a winning position
- **WHEN** an opponent reply leads to a needed own-turn position without an own move whose evaluation is winning for me
- **THEN** that reply counts as fully covered, as if it were answered

### Requirement: Openings landing
The web app SHALL open the first repertoire's overview (White first) when `/openings` is opened, replacing the history
entry; with no repertoire it SHALL show "No repertoires yet" with an "Add a repertoire" button.

#### Scenario: Repertoires saved
- **WHEN** a Black and a White repertoire exist and the user opens `/openings`
- **THEN** the URL becomes `/openings/<White id>`

#### Scenario: No repertoires
- **WHEN** no repertoire exists
- **THEN** "No repertoires yet" is shown with "Add a repertoire"

### Requirement: Openings header
Every `/openings/:id` page SHALL show the heading "Openings", a "Repertoires" switcher with one link per repertoire
(the shown one current) and an "Add a repertoire" button, and section tabs Overview, Build, Practice (with the due
count when above 0) and Tree, the current one marked; the settings and import pages mark no tab.

#### Scenario: Switch repertoire
- **WHEN** the user is on `/openings/w1/tree?line=e2e4` and picks the repertoire `b1`
- **THEN** `/openings/b1/tree` opens, keeping the section and dropping the line

#### Scenario: Switch from settings
- **WHEN** the user is on `/openings/w1/settings` and picks `b1`
- **THEN** `/openings/b1` opens

#### Scenario: Due count on the Practice tab
- **WHEN** the shown repertoire has 54 due moves
- **THEN** the Practice tab reads "Practice" with "54"

### Requirement: Biggest gaps on the overview
The overview SHALL list up to 8 biggest gaps, each with its numbered SAN line, opening name, incidence and a "Fill"
link to the builder at the gap, plus an "Autofill all gaps" button opening the autofill dialog when a gap exists;
without gaps it says "No gaps at this coverage depth." ("Looking for gaps…" while `updating`).

#### Scenario: Fill a gap
- **WHEN** the biggest gap is `1.d4 d5 2.Nc3 Bf5` at 3.3%
- **THEN** its row shows "3.3%" and "Fill" opens `/openings/<id>/build?line=d2d4,d7d5,b1c3,c8f5`

### Requirement: Repertoire quality on the overview
The overview SHALL show "Repertoire quality" with Effectiveness, Soundness and Learnability as whole numbers out of
100, each with its hint, or "Calculating…" while `updating` and "Stats appear once your repertoire has some moves."
otherwise, and links "Import a PGN or Lichess study" (to the import page) and "Repertoire settings".

#### Scenario: Stats known
- **WHEN** the stats are effectiveness 54.2, soundness 96 and learnability 31.6
- **THEN** the section shows 54, 96 and 32
