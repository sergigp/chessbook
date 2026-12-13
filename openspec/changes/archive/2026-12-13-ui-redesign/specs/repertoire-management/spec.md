## MODIFIED Requirements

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

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Tree repertoire picker
**Reason**: The Openings header's repertoire switcher chooses the repertoire for every tab.
**Migration**: `/tree?repertoire=<id>` redirects to `/openings/<id>/tree`; `/tree` redirects to `/openings`.
