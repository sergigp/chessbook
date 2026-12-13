## MODIFIED Requirements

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

## ADDED Requirements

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
