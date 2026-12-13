# repertoire-builder Specification

## Purpose
The repertoire builder is where moves are added to and removed from a repertoire. It covers the move-editing API (adding lines, removing moves with their orphaned continuations, disabling moves, notes), bulk operations (autofill of gaps, removing autofilled moves, trimming rare lines) and the web builder screen: board navigation, candidate and reply lists, automatic opponent replies, the replace-or-alternative confirmation and the autofill dialog.

## Requirements

### Requirement: Stored move shape
The system SHALL store each repertoire move as an edge identified by the repertoire, the normalised position it is played from and its UCI move (unique per repertoire), with SAN, the position after it, `mine` (true when played by the repertoire's side), `source` (`manual`, `autofill` or `import`), `disabled` and a creation time.

#### Scenario: Opponent move
- **WHEN** a black reply is saved in a white repertoire
- **THEN** it is stored with `mine: false`

### Requirement: Add line endpoint
The system SHALL expose `POST /api/repertoires/:id/moves` with `{ line }` (UCI moves from the start position), play the line, and save every ply not yet stored as a `manual` move, answering 200 with `{ added, removed: 0 }`. A new own move at a position that already has one is saved as an alternative.

#### Scenario: Extend a line
- **WHEN** the repertoire holds 1.e4 e5 and the line e2e4,e7e5,g1f3 is posted
- **THEN** only 2.Nf3 is added and the response is `{ "added": 1, "removed": 0 }`

#### Scenario: Alternative own move
- **WHEN** a black repertoire holds 1.e4 e5 and the line e2e4,c7c5 is posted
- **THEN** 1…c5 is added beside 1…e5

#### Scenario: Illegal line
- **WHEN** the line contains an illegal move (e.g. e2e4,e2e4)
- **THEN** the response is 400 with `{ "error": "Illegal line e2e4 e2e4" }` and nothing is saved

#### Scenario: Malformed move
- **WHEN** a line element is not UCI (e.g. "castle")
- **THEN** the response is 400

#### Scenario: Unknown repertoire
- **WHEN** the repertoire does not exist
- **THEN** the response is 404

### Requirement: Remove move endpoint
The system SHALL expose `DELETE /api/repertoires/:id/moves` with `{ epd, uci }`, removing that move plus every stored move no longer reachable from the start position through stored moves (disabled ones included), answering 200 with `{ added: 0, removed }`. Moves still reachable by transposition are kept, and practice cards of removed moves are deleted. When exactly one move was removed the response also carries an `undoToken` that restores it through the restore endpoint for at least 10 minutes (until the server restarts).

#### Scenario: Remove with continuation
- **WHEN** 2.Nf3 is removed from 1.e4 e5 2.Nf3 Nc6 while 1.e4 c5 2.Nf3 is also stored
- **THEN** 2.Nf3 and 2…Nc6 are removed (`removed: 2`) and the 1.e4 c5 2.Nf3 line stays, with no `undoToken`

#### Scenario: Remove a single move
- **WHEN** the last move of a line is removed
- **THEN** the response is `{ added: 0, removed: 1, undoToken }`

#### Scenario: Move not in repertoire
- **WHEN** the move is not stored
- **THEN** the response is 404 with `{ "error": "Move <uci> not in repertoire" }`

### Requirement: Restore removed move endpoint
The system SHALL expose `POST /api/repertoires/:id/moves/restore` with `{ token }`, putting back the move removed with that undo token exactly as it was (same source, disabled flag and creation time, its practice card, review history and note) and answering 200 with `{ added: 1, removed: 0 }`. A token is used at most once. It SHALL answer 409 with `{ error }` when the token is unknown, expired, already used or belongs to another repertoire, when the move was saved again meanwhile, or when the position it is played from is no longer reachable; 404 when the repertoire does not exist.

#### Scenario: Restore an autofilled disabled move
- **WHEN** a disabled autofilled move with a reviewed practice card and a note is removed and its undo token is posted to the restore endpoint
- **THEN** the response is `{ added: 1, removed: 0 }` and the move is stored again as autofilled and disabled, with the same card, review history and note

#### Scenario: Token used twice
- **WHEN** the same undo token is posted twice
- **THEN** the second response is 409

#### Scenario: Move saved again
- **WHEN** the removed move was saved again before the restore
- **THEN** the response is 409 and the stored move is unchanged

### Requirement: Disable move endpoint
The system SHALL expose `PATCH /api/repertoires/:id/moves` with `{ epd, uci, disabled }`, setting the flag and answering 200 with the updated move. Disabled own moves stay stored but are treated as absent for coverage, gaps, mastery and due counts.

#### Scenario: Disable
- **WHEN** 1.e4 is disabled
- **THEN** the response is the move with `disabled: true` and the starting position becomes a gap

#### Scenario: Move not in repertoire
- **WHEN** the move is not stored
- **THEN** the response is 404

### Requirement: Notes endpoint
The system SHALL expose `PUT /api/repertoires/:id/notes` with `{ epd, uci, text }` (text up to 4000 characters), upserting the note of a stored move and answering 204; an empty or whitespace-only text deletes the note.

#### Scenario: Save then delete
- **WHEN** "Best by test" is saved on 1.e4 and then an empty text is saved
- **THEN** both responses are 204 and the note no longer exists

#### Scenario: Move not in repertoire
- **WHEN** the move is not stored
- **THEN** the response is 404

### Requirement: Autofill endpoint
The system SHALL expose `POST /api/repertoires/:id/autofill` with `weights` (`effectiveness`, `soundness`, `learnability`, integers 0-6 summing to exactly 6), optional `gapEpd` and optional `maxLookups` (1-1000, default 40), answering 200 with `{ added, removed: 0, remaining }`.

#### Scenario: Invalid weights
- **WHEN** the weights are 3/3/3
- **THEN** the response is 400

#### Scenario: Unknown repertoire
- **WHEN** the repertoire does not exist
- **THEN** the response is 404

### Requirement: Autofill move choice
The system SHALL, at an own-turn gap, choose among band explorer moves not already stored there that have at least 50 games and do not lose 150 cp or more, scoring each by the weighted sum of min-max normalised effectiveness (peer score), soundness (negative eval loss) and learnability (band popularity + masters share), with unknown values scored 0.5 and ties going to the more played move. When no candidate qualifies, nothing is saved at that gap.

#### Scenario: Most effective move
- **WHEN** autofill runs with weights 6/0/0 at the gap after 1.e4 e5
- **THEN** the move with the best peer score (3.Bc4 in the fixture) is saved

#### Scenario: Blunder excluded
- **WHEN** the most effective candidate loses 160 cp
- **THEN** the next best candidate is saved instead

### Requirement: Autofill expansion
The system SHALL fill breadth-first: it keeps the positions to fill in one queue ordered by incidence (highest first, shorter line on ties). For each position taken from the queue it saves the moves leading to it that are not yet stored and the chosen move, then every opponent reply whose incidence (position incidence × reply share) is at least the threshold and whose resulting position is within the line depth (reached after fewer than 2 × line depth plies), all with source `autofill`, and adds the positions those replies reach to the queue. A position is skipped when it already has an enabled own move or lies past the line depth; a line stops at a position whose stored evaluation is winning for the repertoire side. When the chosen move reaches a position that ends the line, no reply after it is saved; when a saved reply reaches such a position, no move is chosen there.

#### Scenario: Fill one gap
- **WHEN** a white repertoire with 1.e4 and threshold 0.05 is autofilled at the gap after 1.e4 e5
- **THEN** 1…e5, 2.Bc4, and the needed replies 2…Nf6 and 2…Nc6 are saved (`added: 4`, `remaining: false`)

#### Scenario: Siblings before depth
- **WHEN** a white repertoire with 1.e4 is autofilled with a budget that allows only part of the work, and the replies 1…e5 (50%) and 1…c5 (30%) are both gaps
- **THEN** White's 2nd move is saved after both 1…e5 and 1…c5 before any move deeper than the 2nd is saved below 1…e5

#### Scenario: Stops at the line depth
- **WHEN** a white repertoire with line depth 2 and 1.e4 is autofilled
- **THEN** moves are saved up to White's 2nd move, no opponent reply after White's 2nd move is saved, and nothing past it

#### Scenario: Stop at a winning move
- **WHEN** the same gap is autofilled and the position after 2.Bc4 has a stored evaluation of +2.0 for White with winning threshold 1.5
- **THEN** only 1…e5 and 2.Bc4 are saved (`added: 2`, `remaining: false`)

### Requirement: Autofill scope
The system SHALL seed the queue with the gap at `gapEpd` when given, otherwise with every current gap; at most 200 positions are filled per call, after which it answers `remaining: true`. When `gapEpd` is not a current gap but is a position of the repertoire, it SHALL seed the queue with the gaps whose line passes through it; when it is not in the repertoire it SHALL answer 404.

#### Scenario: Resume below an answered gap
- **WHEN** autofill is requested for the position after 1.e4 e5 that already has 2.Bc4
- **THEN** the needed replies after 2.Bc4 are filled (`added: 2`)

#### Scenario: Position outside the repertoire
- **WHEN** `gapEpd` is the position after 1.d4 d5 in a 1.e4 repertoire
- **THEN** the response is 404

### Requirement: Autofill lookup budget
The system SHALL use cached explorer data freely but make at most `maxLookups` band explorer network requests per call; once exceeded, further lookups count as unavailable, the call stops filling and answers `remaining: true` so the client calls again.

#### Scenario: Budget runs out
- **WHEN** every-gap autofill runs with `maxLookups: 1`
- **THEN** exactly one network request is made, the moves it allowed are saved and the response has `remaining: true`

### Requirement: Remove autofilled moves endpoint
The system SHALL expose `DELETE /api/repertoires/:id/autofill`, removing every move with source `autofill` and every move left unreachable from the start (including manual ones), answering 200 with `{ added: 0, removed }`.

#### Scenario: Orphaned manual move
- **WHEN** an autofilled 2.Nf3 is followed by a manual 2…Nc6
- **THEN** both are removed (`removed: 2`) and the manual 1.e4 e5 stays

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

### Requirement: Builder URL and position
The web builder SHALL live at `/repertoires/:id/build?line=<uci,uci,…>`, showing the position reached by the line; a missing, malformed or illegal line shows the start position. Navigating replaces the history entry, and Escape (outside text inputs) returns to the repertoire overview.

#### Scenario: Illegal line param
- **WHEN** the URL has `?line=e2e4,e2e4`
- **THEN** the builder shows the start position

### Requirement: Builder mode banner
The web builder SHALL show a "Build" mode banner reading "Moves you choose are saved to your repertoire." with a "Practice it" link to practise the repertoire (omitted in onboarding).

#### Scenario: Banner
- **WHEN** the builder opens for a repertoire
- **THEN** the build banner and the practice link are shown

### Requirement: Own-turn panel
The web builder SHALL, on my turn, title the panel "Choose your first move" or "Choose a response to <move>", list my saved moves, and list candidate moves excluding saved ones (first 6, then "Show N more"), with an optional stats view (Masters %, eval, peer results) remembered across visits.

#### Scenario: Saved moves excluded
- **WHEN** 1.e4 is saved at the start
- **THEN** it appears under "Your move" and not among the candidates

### Requirement: Opponent-turn panel
The web builder SHALL, on the opponent's turn, title the panel "Which first move do you want to prepare against?" or "What will your opponent play after <move>?" and list replies by share, labelled Prepared when an enabled own answer is saved after it, Optional when it is unanswered and the line has ended or the position it reaches is past the line depth, Needs a move when incidence × share ≥ threshold (or unknown), else Rare.

#### Scenario: Rare reply
- **WHEN** an unanswered reply's incidence × share is below the threshold
- **THEN** it is labelled Rare

#### Scenario: Reply past the line depth
- **WHEN** the line depth is 2, the builder shows 1.e4 e5 2.Nf3 and the frequent reply 2…Nc6 is unanswered
- **THEN** 2…Nc6 is labelled Optional

#### Scenario: Reply after the line ended
- **WHEN** the line has ended at this position and a likely reply is unanswered
- **THEN** it is labelled Optional, not Needs a move

### Requirement: Saving an own move
The web builder SHALL, when I choose or play a move on my turn where no own move is saved, save the whole line from the start (opponent replies on it included), show it as saved immediately and navigate to it, then follow the automatic opponent reply rule; choosing an already-saved move only navigates (also followed by that rule). A failed save shows "Could not save the move: <reason>".

#### Scenario: Save and continue
- **WHEN** I play 1.e4 at the start of an empty white repertoire and several replies need a move
- **THEN** the line e2e4 is saved and the builder stays at 1.e4 showing the opponent-turn panel

#### Scenario: Opponent move on the board
- **WHEN** I play a move on the opponent's turn
- **THEN** the builder only navigates; nothing is saved until my next own move

### Requirement: Automatic opponent reply
The web builder SHALL, after saving or continuing an own move, auto-play a reply after 300 ms only when exactly one reply is labelled Needs a move, highlighting it with an amber arrow and "Playing the only reply that needs a move…"; with none or several it stays on the opponent-turn panel. When the line has ended at the position reached, no reply is auto-played.

#### Scenario: Prepared replies skipped
- **WHEN** the most likely reply is already prepared and the second is the only one that needs a move
- **THEN** the second reply is auto-played

#### Scenario: Several replies need a move
- **WHEN** two replies need a move after my move
- **THEN** no reply is played and the replies are listed

#### Scenario: No reply needs a move
- **WHEN** every reply is prepared, rare or optional
- **THEN** no reply is played

#### Scenario: Line ended by my move
- **WHEN** I save a move that reaches a position winning for me by at least the winning threshold
- **THEN** the builder stays on that position and shows the line-end callout instead of playing a reply

### Requirement: Replace or add alternative confirmation
The web builder SHALL, when I choose a new own move where own moves are already saved, ask "Replace your move with <move>?" listing each saved move with its main continuation (up to 10 plies) and how many saved moves would be removed; "Replace" removes the old move and its orphaned continuation then saves the new move (toast "Replaced X with Y"), "Keep both" saves it as an alternative, Cancel does nothing.

#### Scenario: Replace
- **WHEN** 3.Bc4 is saved and I choose 3.Bb5 and click "Replace 3.Bc4"
- **THEN** 3.Bc4 and the moves after it are removed and 3.Bb5 is saved

#### Scenario: Keep both
- **WHEN** I click "Keep both (add alternative)"
- **THEN** 3.Bb5 is saved beside 3.Bc4

### Requirement: Saved move actions
The web builder SHALL let me continue down, remove, disable/enable and annotate each saved own move. Removing shows "Removed X" (with Undo restoring it when only that move was removed) or "Removed X and N moves after it". Notes are edited inline (up to 4000 characters, Ctrl/Cmd+Enter saves, blank text removes the note).

#### Scenario: Undo a single removal
- **WHEN** I remove a move with nothing after it and click Undo
- **THEN** the move is restored exactly as it was (source, disabled flag, practice card, review history and note)

### Requirement: Builder navigation
The web builder SHALL keep a trail of the moves I stepped back from: previous/next toolbar buttons and ←/→/Home/End keys move along the trail, the move list jumps to any ply, and stepping forward past the trail plays my first enabled saved move (my turn, followed by the automatic opponent reply rule) or, on the opponent's turn, the most likely reply that needs a move (else the most likely reply; none once the line has ended). Keys are ignored with modifiers, while typing, or while a dialog is open.

#### Scenario: Step back and forward
- **WHEN** I am at 1.e4 e5 2.Nf3 and press ← twice then →
- **THEN** the position after 1.e4 e5 is shown and the move list still shows 2.Nf3

#### Scenario: Step forward on the opponent's turn
- **WHEN** I am at 1.e4 with no trail ahead, 1…e5 is prepared and 1…c5 is the most likely reply needing a move
- **THEN** → plays 1…c5

### Requirement: Gap callout and biggest gap
The web builder SHALL, on my turn with no enabled own move, show "This position is a gap" with an "Autofill this gap" button when the position is needed, "No move saved here" with "This position is past your line depth (move N), so it is optional." when it is reached after 2 × line depth plies or more, or "No move saved here" (optional) when it is rare. When the line has ended at this position or before it, none of these is shown. Outside the biggest gap it SHALL offer "Go to your biggest gap" with its incidence.

#### Scenario: Rare position
- **WHEN** the position's incidence is below the threshold and no own move is saved
- **THEN** "No move saved here" is shown without an autofill button

#### Scenario: Position past the line depth
- **WHEN** the line depth is 2 and the builder shows White's 3rd move with no own move saved
- **THEN** "No move saved here" and "This position is past your line depth (move 2), so it is optional." are shown without an autofill button

#### Scenario: Winning position
- **WHEN** the position is needed, no own move is saved and its evaluation is winning for me
- **THEN** no gap callout and no autofill button are shown; the line-end callout is shown instead

### Requirement: Autofill weights dialog
The web app SHALL offer an autofill dialog where exactly 6 points are distributed between Effectiveness, Soundness and Learnability (default 2/2/2); Autofill is enabled only when all 6 are assigned.

#### Scenario: Points left
- **WHEN** only 5 points are assigned
- **THEN** "Assign 1 more point" is shown and Autofill is disabled

### Requirement: Autofill run
The web app SHALL, for a gap, call autofill with that gap without saving any move itself (the server saves the moves leading to the gap as autofilled), calling it repeatedly while the server reports `remaining`, up to 60 calls, refreshing repertoire data every 3 calls; a 404 after the first call ends the run. Stop cancels after the current call, and the result is toasted ("Autofill added N moves", "… before you stopped it", or "Nothing to autofill here").

#### Scenario: Call cap
- **WHEN** the server keeps answering `remaining: true`
- **THEN** the run stops after 60 calls

#### Scenario: Failure
- **WHEN** a call fails
- **THEN** the run stops and the error message is shown

#### Scenario: Reply leading to the gap is autofilled
- **WHEN** a white repertoire has 1.e4 e5 2.Bc4 and the gap after 1.e4 c5 is autofilled from the builder
- **THEN** the web app sends no request to save moves, and 1…c5 is stored with source `autofill`, so "Remove autofilled moves" removes it

### Requirement: Remove autofilled and trim in settings
The web app SHALL confirm "Remove autofilled moves?" (disabled when there are none) and, for trimming, first run a dry run: with 0 moves it shows "Nothing to trim: every move is still needed", otherwise it asks "Trim N moves?" and on confirmation trims and shows "Trimmed N moves".

#### Scenario: Nothing to trim
- **WHEN** the dry run reports 0
- **THEN** no confirmation dialog opens

### Requirement: Line-end callout
The web builder SHALL, at the position where the line ends (the first position of the line whose evaluation gives me at least the winning threshold), on either turn, show a callout titled "You're winning (<eval>): this line can end here", the evaluation from my point of view with one decimal (`+1.8`, or `#3` for a mate), containing: "Engine's best move: <SAN>" when the evaluation has a best move; the material sentence; the typical plans from master games for my side (or the existing "No typical plans" message); and the lists "Your strengths", "Your weaknesses", "Their strengths" and "Their weaknesses" from the position assessment, each omitted when empty. At a position after the one where the line ended it SHALL instead show "This line ended after <move> (<eval>). Moves from here are optional." Moves can still be chosen and saved everywhere.

#### Scenario: At the winning position
- **WHEN** I open the builder at a position whose evaluation is +1.8 for me with winning threshold 1.5
- **THEN** the callout "You're winning (+1.8): this line can end here" is shown with the best move, material, plans and assessment lists

#### Scenario: After the winning position
- **WHEN** I continue one move past that position
- **THEN** the note "This line ended after <move> (+1.8). Moves from here are optional." is shown and no gap callout

#### Scenario: Below the threshold
- **WHEN** the position's evaluation is +1.2 for me with winning threshold 1.5
- **THEN** no line-end callout is shown and the panel behaves as before
