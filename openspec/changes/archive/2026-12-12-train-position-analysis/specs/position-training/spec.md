## MODIFIED Requirements

### Requirement: Analysis yields to the user
The system SHALL never interrupt a search the user is waiting for (the builder's evaluation, checking a training
move, explaining a failed training move, the training analysis board) with background analysis; such a search
interrupts a background one, which restarts once the engine is free.

#### Scenario: Builder open during analysis
- **WHEN** the builder starts evaluating a position while a game is being analysed
- **THEN** the builder's search runs at once and the interrupted position is searched again afterwards

#### Scenario: Explaining a failed move during analysis
- **WHEN** I fail a training position while a game is being analysed
- **THEN** the explanation's searches run at once and the interrupted position is searched again afterwards

### Requirement: Feedback after a position
The system SHALL show, once a position ends, the grade (Best, Good, Inaccuracy or Mistake), the best move with an
arrow ("Your repertoire: <move>" for opening positions), "In the game you played <move>" with the opponent, date and
time control, a link to open the game on its site, an "Analyse" button and a "Next position" button; then it sends
the answer. A failed position that is not an opening position also shows the mistake explanation.

#### Scenario: Failed blunder
- **WHEN** I fail a blunder from a Lichess blitz game against `rival` on Nov 28
- **THEN** "Mistake", "Best move: Nf3", "In the game you played Bxe5 vs rival (1490) · Nov 28 · blitz", a link
  "Open the game on Lichess", the mistake explanation and an "Analyse" button are shown and `POST /api/train/answers`
  is sent with `grade: "mistake"`

#### Scenario: Solved position
- **WHEN** I solve a position
- **THEN** the feedback shows the "Analyse" button and no mistake explanation

## ADDED Requirements

### Requirement: Mistake scores
The system SHALL show, in the feedback of a failed position that is not an opening position, the score of my move
and of the best move from White's view: "Your move <san>: <score> · Best <san>: <score>", scores as `+0.50`,
`-2.00`, `M3`, `-M2`. My move's score is the one it was graded with; the best one is the step's best score.

#### Scenario: Known move
- **WHEN** I play `Ke2`, known at `cp: -200`, where the best move `Nf3` is scored `cp: 50`
- **THEN** "Your move Ke2: -2.00 · Best Nf3: +0.50" is shown

#### Scenario: Opening position
- **WHEN** I fail an opening position
- **THEN** no scores, reason or refutation are shown

#### Scenario: Solved position
- **WHEN** I solve a position with a Good move
- **THEN** no scores, reason or refutation are shown

### Requirement: Mistake refutation
The system SHALL, after a failed non-opening position, search the position after my move with the browser engine to
depth 16 and show its line as "Refutation: <moves>" (numbered SAN, at most 8 plies) with a "Show on board" button;
"Analysing your move…" is shown meanwhile. Without the engine no refutation or reason is shown; the scores still are.

#### Scenario: Refutation
- **WHEN** I fail a position after `1.e4 e5` with `2.Ke2` and the engine answers `d7d5 e4d5 d8d5`
- **THEN** "Refutation: 2…d5 3.exd5 Qxd5" is shown

#### Scenario: While searching
- **WHEN** the refutation search has not reached depth 16
- **THEN** "Analysing your move…" is shown together with the scores and "Next position"

#### Scenario: Engine unavailable
- **WHEN** the browser cannot run the engine and I fail a position
- **THEN** the scores are shown and no refutation, reason or "Analysing your move…"

#### Scenario: Show on board
- **WHEN** I click "Show on board"
- **THEN** the analysis board opens at the training position with my move and the refutation in its move list,
  showing the position after my move

### Requirement: Mistake reason
The system SHALL show at most one reason sentence for a failed non-opening position, from the first rule that holds:
"Allows mate in <n>" (the refutation's score is a mate against me), "Missed mate in <n>" (the best score is a mate for
me), "Loses <piece>" (my line loses material), "Missed winning <piece>" (the best line wins material my line does not).
No rule holding: no sentence.

#### Scenario: Allows mate
- **WHEN** the refutation is scored mate in 2 against me
- **THEN** "Allows mate in 2" is shown

#### Scenario: Missed mate
- **WHEN** the step's best score is mate in 3 for me and my move does not allow mate
- **THEN** "Missed mate in 3" is shown

#### Scenario: Nothing proven
- **WHEN** my move loses no material, allows no mate and the best line wins no material and mates nobody
- **THEN** no reason sentence is shown

### Requirement: Material in a line
The system SHALL measure a line's material as my material minus the opponent's (pawn 1, knight 3, bishop 3, rook 5,
queen 9) at its end: at most 10 plies, plus one more when the 10th is a capture and the line goes on. My line is my
move then the refutation; the best line is a depth-16 search from the position before my move, run after the
refutation's.

#### Scenario: Recapture counted
- **WHEN** the 10th ply of my line captures a knight and the 11th recaptures it
- **THEN** the knight counts on neither side

#### Scenario: Short line
- **WHEN** the refutation has 3 plies
- **THEN** material is measured after my move and those 3 plies

### Requirement: Material reason wording
The system SHALL name a material loss `d` (at least 1, compared with the position before my move) by the first that
holds: `d ≥ 9` and I lost a queen more than the opponent → "the queen"; `d ≥ 5` and a rook → "a rook"; `d ≥ 3` and a
knight → "a knight", a bishop → "a bishop"; `d = 2`, a rook lost for a minor piece → "the exchange"; `d ≤ 2` and pawns →
"a pawn" / "two pawns"; else "material". A missed win is named the same way from the opponent's losses.

#### Scenario: Hanging knight
- **WHEN** my line ends a knight down with nothing back
- **THEN** "Loses a knight" is shown

#### Scenario: Exchange
- **WHEN** my line ends with my rook traded for the opponent's bishop
- **THEN** "Loses the exchange" is shown

#### Scenario: Mixed loss
- **WHEN** my line ends a bishop and a pawn down
- **THEN** "Loses a bishop" is shown

#### Scenario: Missed rook
- **WHEN** the best line wins a rook and my line wins nothing
- **THEN** "Missed winning a rook" is shown

#### Scenario: Small loss without a pawn
- **WHEN** my line ends one point down with my knight traded for two pawns
- **THEN** "Loses material" is shown

### Requirement: Analysis board
The system SHALL turn the session's board, on "Analyse", into an analysis board at the training position (where the
feedback board is): eval bar, moves for both sides, a move list with ←/→/Home/End, "Back to the position" and "Close
analysis" (back to the feedback board); the feedback and "Next position" stay shown.

#### Scenario: After a solved position
- **WHEN** I solve a position and click "Analyse"
- **THEN** the board shows the training position, movable for the side to move, with an eval bar and an empty move list

#### Scenario: After a failed position
- **WHEN** I fail a position and click "Analyse"
- **THEN** the analysis board opens at the position before my failed move

#### Scenario: Moves for both sides
- **WHEN** I play `Nf3` then `…Nc6` on the analysis board
- **THEN** both are played, listed in the move list, and ← shows the position after `Nf3`

#### Scenario: A new move mid-line
- **WHEN** I step back to the start of `Nf3 Nc6` and play `Nc3`
- **THEN** the move list is `Nc3` alone; playing `Nf3` instead keeps `Nf3 Nc6` and shows the position after `Nf3`

#### Scenario: Back to the position
- **WHEN** I click "Back to the position"
- **THEN** the move list is empty and the board shows the training position

#### Scenario: Next position from the analysis
- **WHEN** I click "Next position" with the analysis board open
- **THEN** the next position starts on a normal training board

### Requirement: Analysis engine lines
The system SHALL search the analysis board's position with the browser engine to depth 18 with 3 lines, once the
mistake explanation's searches have ended, showing the eval bar and each line's score and numbered SAN (at most 8
plies); clicking a line replaces the moves after the shown one with it and shows its first move.

#### Scenario: Three lines
- **WHEN** the engine reports three lines for the shown position
- **THEN** three lines are listed best first, each with its score and moves, and the eval bar shows the best score

#### Scenario: Play a line
- **WHEN** I click the line `Nf3 Nc6 Bb5`
- **THEN** the move list holds those moves after the shown one and the board shows the position after `Nf3`

#### Scenario: Waits for the explanation
- **WHEN** I open the analysis board while the refutation is still being searched
- **THEN** the analysis search starts only once the explanation's searches have ended

#### Scenario: Engine unavailable
- **WHEN** the browser cannot run the engine
- **THEN** the analysis board still takes moves, shows no eval bar and says "The engine can't run in this browser"
