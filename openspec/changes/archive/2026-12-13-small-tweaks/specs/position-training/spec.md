## MODIFIED Requirements

### Requirement: Feedback after a position

The system SHALL show, once a position ends, the grade (Best, Good, Inaccuracy or Mistake), the best move with an
arrow ("Your repertoire: <move>" for opening positions), "In the game you played <move>" with the opponent, date and
time control, a link "Analyse on Lichess" or "Analyse on Chess.com" (by the game's site) to that site's analysis board
at the training position, and a "Next position" button; then it sends the answer. A failed position that is not an
opening position also shows the mistake explanation.

#### Scenario: Failed blunder

- **WHEN** I fail a blunder from a Lichess blitz game against `rival` on Nov 28
- **THEN** "Mistake", "Best move: Nf3", "In the game you played Bxe5 vs rival (1490) · Nov 28 · blitz", a link
  "Analyse on Lichess" and the mistake explanation are shown and `POST /api/train/answers` is sent with
  `grade: "mistake"`

#### Scenario: Solved position

- **WHEN** I solve a position
- **THEN** the feedback shows no mistake explanation and no "Analyse" button

#### Scenario: Chess.com analysis link

- **WHEN** a position of a Chess.com game where I play Black ends at the position after `1.e4 e5 2.Nf3`
- **THEN** "Analyse on Chess.com" links to
  `https://www.chess.com/analysis?fen=rnbqkbnr%2Fpppp1ppp%2F8%2F4p3%2F4P3%2F5N2%2FPPPP1PPP%2FRNBQKB1R%20b%20KQkq%20-%200%201&flip=true`
  in a new tab

#### Scenario: Lichess analysis link

- **WHEN** a position of a Lichess game where I play White ends at the position after `1.e4 e5`
- **THEN** "Analyse on Lichess" links to
  `https://lichess.org/analysis/standard/rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR_w_KQkq_-_0_1` in a new tab;
  for a position where I play Black the link ends with `?color=black`

### Requirement: Session streak and summary

The system SHALL show the streak during the session, updated after each answer, and at the end "Solved <s> of <n>",
the accuracy ("Accuracy <p>%", solved over positions, rounded), the result per kind present in the session
("Blunders 2/3", "Missed chances", "Ordinary", "Opening"), the best run of solved positions in a row ("Best run <r>"),
the streak, the session's pips, a "Train again" button that starts a new session and "Back to Train" that shows the
Train overview.

#### Scenario: End of session

- **WHEN** I solve 7 of 10 positions
- **THEN** "Solved 7 of 10", "Accuracy 70%" and the current streak are shown

#### Scenario: Results per kind

- **WHEN** a session had 3 blunders (2 solved) and 2 opening positions (2 solved) and no other kind
- **THEN** "Blunders 2/3" and "Opening 2/2" are shown and no other kind

#### Scenario: Best run

- **WHEN** the results were solved, solved, failed, solved, solved, solved
- **THEN** "Best run 3" is shown

#### Scenario: Back to Train

- **WHEN** I click "Back to Train"
- **THEN** the Train overview is shown under the My games header with the updated positions ready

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
- **THEN** the analysis board shows the training position with my move and the refutation in its move list, showing
  the position after my move

### Requirement: Analysis board

The system SHALL turn the session's board, as soon as a position ends, into an analysis board at the training
position (before my last move): eval bar, the best move's arrow while that position is shown, moves for both sides, a
move list with ←/→/Home/End and "Back to the position"; the feedback and "Next position" stay shown.

#### Scenario: After a solved position

- **WHEN** I solve a position
- **THEN** the board shows the training position, movable for the side to move, with an eval bar, the best move's
  arrow and an empty move list, with no "Analyse" or "Close analysis" button

#### Scenario: After a failed position

- **WHEN** I fail a position
- **THEN** the analysis board shows the position before my failed move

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

- **WHEN** I click "Next position"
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

- **WHEN** a failed position ends while the refutation is still being searched
- **THEN** the analysis search starts only once the explanation's searches have ended

#### Scenario: Engine unavailable

- **WHEN** the browser cannot run the engine
- **THEN** the analysis board still takes moves, shows no eval bar and says "The engine can't run in this browser"

## ADDED Requirements

### Requirement: Full-screen training session

The system SHALL show a running session on the whole screen like the game page, without the My games header and
tabs: the board as big as the height allows and a side panel titled "Train" with "Position <i> of <n>" and a back
button to the Train overview. The overview stays under the My games header.

#### Scenario: Session started

- **WHEN** I click "Start training"
- **THEN** the board and the "Train" panel are shown and the My games header and tabs are not

#### Scenario: Leave a session

- **WHEN** I click the panel's back button during a session
- **THEN** the Train overview is shown under the My games header

### Requirement: Session progress

The system SHALL show during a session one pip per position, in order, each to do, solved or failed, the current one
marked, and the line "<done> done · <solved> solved · <failed> failed".

#### Scenario: Mid-session

- **WHEN** in a session of 10 I solved positions 1 and 3, failed position 2 and play position 4
- **THEN** pips 1 and 3 are solved, pip 2 failed, pip 4 current, pips 5 to 10 to do, and "3 done · 2 solved · 1
  failed" is shown

#### Scenario: Position ends

- **WHEN** I fail the current position
- **THEN** its pip turns failed and the counts update before I click "Next position"

### Requirement: Common replies in the analysis

The system SHALL list under the engine lines, as "Common replies", the 5 moves most played in my rating band at the
analysis board's shown position (SAN, games, White/draw/Black results), most played first; clicking one plays it on
the analysis board. "Looking up common replies…" is shown while they load; with no games the section is hidden.

#### Scenario: Replies known

- **WHEN** the shown position has band moves `Nc6` (1,200 games), `Nf6` (800) and `d6` (40)
- **THEN** "Common replies" lists `Nc6`, `Nf6`, `d6` in that order, each with its games and results bar

#### Scenario: Play a reply

- **WHEN** I click `Nc6`
- **THEN** `Nc6` is played on the analysis board and the replies of the position after it are listed

#### Scenario: Middlegame without games

- **WHEN** the shown position has no games in my band
- **THEN** no "Common replies" section is shown

#### Scenario: Still loading

- **WHEN** the explorer answers `pending` with no moves yet
- **THEN** "Looking up common replies…" is shown until the moves arrive
