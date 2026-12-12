## MODIFIED Requirements

### Requirement: Autofill expansion
The system SHALL fill breadth-first: it keeps the positions to fill in one queue ordered by incidence (highest first, shorter line on ties). For each position taken from the queue it saves the moves leading to it that are not yet stored and the chosen move, then every opponent reply whose incidence (position incidence × reply share) is at least the threshold and whose resulting position is within the line depth (reached after fewer than 2 × line depth plies), all with source `autofill`, and adds the positions those replies reach to the queue. A position is skipped when it already has an enabled own move or lies past the line depth; a line stops at a position whose stored evaluation is winning for the repertoire side.

#### Scenario: Fill one gap
- **WHEN** a white repertoire with 1.e4 and threshold 0.05 is autofilled at the gap after 1.e4 e5
- **THEN** 1…e5, 2.Bc4, and the needed replies 2…Nf6 and 2…Nc6 are saved (`added: 4`, `remaining: false`)

#### Scenario: Siblings before depth
- **WHEN** a white repertoire with 1.e4 is autofilled with a budget that allows only part of the work, and the replies 1…e5 (50%) and 1…c5 (30%) are both gaps
- **THEN** White's 2nd move is saved after both 1…e5 and 1…c5 before any move deeper than the 2nd is saved below 1…e5

#### Scenario: Stops at the line depth
- **WHEN** a white repertoire with line depth 2 and 1.e4 is autofilled
- **THEN** moves are saved up to White's 2nd move, no opponent reply after White's 2nd move is saved, and nothing past it

### Requirement: Autofill scope
The system SHALL seed the queue with the gap at `gapEpd` when given, otherwise with every current gap; at most 200 positions are filled per call, after which it answers `remaining: true`. When `gapEpd` is not a current gap but is a position of the repertoire, it SHALL seed the queue with the gaps whose line passes through it; when it is not in the repertoire it SHALL answer 404.

#### Scenario: Resume below an answered gap
- **WHEN** autofill is requested for the position after 1.e4 e5 that already has 2.Bc4
- **THEN** the needed replies after 2.Bc4 are filled (`added: 2`)

#### Scenario: Position outside the repertoire
- **WHEN** `gapEpd` is the position after 1.d4 d5 in a 1.e4 repertoire
- **THEN** the response is 404

### Requirement: Trim endpoint
The system SHALL expose `POST /api/repertoires/:id/trim` with `{ dryRun }`, selecting every subtree rooted at a non-manual move that is either below half the effective threshold in incidence or played from a position no walked path reaches in fewer than 2 × line depth plies, and whose every move is non-manual and meets one of those two conditions too, plus moves left unreachable; moves with unknown incidence are kept. A dry run only counts them; otherwise they are deleted. It SHALL answer 200 with `{ added: 0, removed }`.

#### Scenario: Dry run
- **WHEN** a dry run finds 2 trimmable moves
- **THEN** the response is `{ "added": 0, "removed": 2 }` and nothing is deleted

#### Scenario: Trim
- **WHEN** `dryRun` is false
- **THEN** the same moves are deleted and manual moves are kept

#### Scenario: Trim past the line depth
- **WHEN** a white repertoire with line depth 2 holds manual 1.e4 e5 2.Nf3, autofilled 2…Nc6 3.Bc4 and manual 2…d6 3.d4
- **THEN** 2…Nc6 is kept (played from a position within the depth), 3.Bc4 is removed, and the manual 3.d4 is kept

#### Scenario: Transposition within the depth keeps a move
- **WHEN** an autofilled move is played from a position reached past the depth on one path and within it on another
- **THEN** it is kept

### Requirement: Opponent-turn panel
The web builder SHALL, on the opponent's turn, title the panel "Which first move do you want to prepare against?" or "What will your opponent play after <move>?" and list replies by share, labelled Prepared when an enabled own answer is saved after it, Optional when it is unanswered and the line has ended or the position it reaches is past the line depth, Needs a move when incidence × share ≥ threshold (or unknown), else Rare.

#### Scenario: Rare reply
- **WHEN** an unanswered reply's incidence × share is below the threshold
- **THEN** it is labelled Rare

#### Scenario: Reply past the line depth
- **WHEN** the line depth is 2, the builder shows 1.e4 e5 2.Nf3 and the frequent reply 2…Nc6 is unanswered
- **THEN** 2…Nc6 is labelled Optional

### Requirement: Saving an own move
The web builder SHALL, when I choose or play a move on my turn where no own move is saved, save the whole line from the start (opponent replies on it included), show it as saved immediately and navigate to it, then follow the automatic opponent reply rule; choosing an already-saved move only navigates (also followed by that rule). A failed save shows "Could not save the move: <reason>".

#### Scenario: Save and continue
- **WHEN** I play 1.e4 at the start of an empty white repertoire and several replies need a move
- **THEN** the line e2e4 is saved and the builder stays at 1.e4 showing the opponent-turn panel

#### Scenario: Opponent move on the board
- **WHEN** I play a move on the opponent's turn
- **THEN** the builder only navigates; nothing is saved until my next own move

### Requirement: Automatic opponent reply
The web builder SHALL, after saving or continuing an own move, auto-play a reply after 300 ms only when exactly one reply is labelled Needs a move, highlighting it with an amber arrow and "Playing the only reply that needs a move…"; with none or several it stays on the opponent-turn panel.

#### Scenario: Prepared replies skipped
- **WHEN** the most likely reply is already prepared and the second is the only one that needs a move
- **THEN** the second reply is auto-played

#### Scenario: Several replies need a move
- **WHEN** two replies need a move after my move
- **THEN** no reply is played and the replies are listed

#### Scenario: No reply needs a move
- **WHEN** every reply is prepared, rare or optional
- **THEN** no reply is played

### Requirement: Builder navigation
The web builder SHALL keep a trail of the moves I stepped back from: previous/next toolbar buttons and ←/→/Home/End keys move along the trail, the move list jumps to any ply, and stepping forward past the trail plays my first enabled saved move (my turn, followed by the automatic opponent reply rule) or, on the opponent's turn, the most likely reply that needs a move (else the most likely reply; none once the line has ended). Keys are ignored with modifiers, while typing, or while a dialog is open.

#### Scenario: Step back and forward
- **WHEN** I am at 1.e4 e5 2.Nf3 and press ← twice then →
- **THEN** the position after 1.e4 e5 is shown and the move list still shows 2.Nf3

#### Scenario: Step forward on the opponent's turn
- **WHEN** I am at 1.e4 with no trail ahead, 1…e5 is prepared and 1…c5 is the most likely reply needing a move
- **THEN** → plays 1…c5

### Requirement: Gap callout and biggest gap
The web builder SHALL, on my turn with no enabled own move, show "This position is a gap" with an "Autofill this gap" button when the position is needed, "No move saved here" with "This position is past your line depth (move N), so it is optional." when it is reached after 2 × line depth plies or more, or "No move saved here" (optional) when it is rare; outside the biggest gap it SHALL offer "Go to your biggest gap" with its incidence.

#### Scenario: Rare position
- **WHEN** the position's incidence is below the threshold and no own move is saved
- **THEN** "No move saved here" is shown without an autofill button

#### Scenario: Position past the line depth
- **WHEN** the line depth is 2 and the builder shows White's 3rd move with no own move saved
- **THEN** "No move saved here" and "This position is past your line depth (move 2), so it is optional." are shown without an autofill button
