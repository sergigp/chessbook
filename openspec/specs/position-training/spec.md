# position-training Specification

## Purpose
Turns positions from the user's own recent games into training positions (blunders, missed chances, ordinary
positions and opening deviations), analyses the games in the browser to find them, and trains them in mixed sessions
scheduled with spaced repetition.

## Requirements

### Requirement: Recent games
The system SHALL train only on the 100 most recently played stored games of the configured usernames (Lichess and
Chess.com together, compared case-insensitively); older games and games of other usernames are ignored.

#### Scenario: More than 100 games
- **WHEN** 120 games of the configured usernames are stored
- **THEN** the overview reports `totalGames: 100` and no position of the 20 oldest games is analysed or trained

#### Scenario: No username configured
- **WHEN** no username is configured
- **THEN** the overview reports `totalGames: 0`, `analysedGames: 0`, `duePuzzles: 0` and no work

### Requirement: Win chance
The system SHALL measure positions by win chance, 0 to 100 from my side, with the Lichess formula
`50 + 50 · (2 / (1 + e^(−0.00368208 · cp)) − 1)`, centipawns from White's view clamped to ±1000 and a mate scored as
±1000 toward the mating side; a checkmated side has 0 and a stalemate or insufficient material scores 50.

#### Scenario: Even position
- **WHEN** a position is scored `cp: 0`
- **THEN** both sides have win chance 50

#### Scenario: Black's view
- **WHEN** I play Black and the position is scored `cp: 300` from White's view
- **THEN** my win chance is about 24.9

#### Scenario: Mate
- **WHEN** a position is scored `mate: -3` from White's view and I play Black
- **THEN** my win chance is about 97.5, the same as `cp: -1000`

### Requirement: Position scores
The system SHALL score each position of a game from, in order: the stored engine evaluation of the position (of any
source, `train` included), the
`%eval` annotation of the move reaching it in the game's PGN, or the rules for a finished position (checkmate,
stalemate, insufficient material). A position with none of these is unscored.

#### Scenario: Lichess annotation
- **WHEN** a game's PGN has `1. e4 { [%eval 0.17] }` and no evaluation is stored for the position after `1.e4`
- **THEN** that position is scored `cp: 17` and needs no engine work

#### Scenario: Stored evaluation wins
- **WHEN** a position has both a stored evaluation `cp: 40` and an annotation `[%eval 0.17]`
- **THEN** it is scored `cp: 40`

#### Scenario: Mate annotation
- **WHEN** the annotation is `[%eval #-2]`
- **THEN** the position is scored `mate: -2`

### Requirement: Decided positions are ignored
The system SHALL never make a training position of a move of mine whose position before and after both give me a
win chance of 90 or more, or both 10 or less.

#### Scenario: Already winning
- **WHEN** my move took my win chance from 99 to 92
- **THEN** that position is not a training position of any kind

#### Scenario: Out of the decided range
- **WHEN** my move took my win chance from 95 to 60
- **THEN** the position can still be a blunder

### Requirement: Blunders
The system SHALL make a blunder of each position where my move lowered my win chance by 15 or more and it is not a
missed chance.

#### Scenario: Blunder
- **WHEN** my move took my win chance from 52 to 30
- **THEN** the position before my move is a blunder

#### Scenario: Small drop
- **WHEN** my move took my win chance from 52 to 40
- **THEN** the position is not a blunder

### Requirement: Missed chances
The system SHALL make a missed chance of each position where the opponent's previous move raised my win chance by 15
or more and my move then lowered it by 10 or more.

#### Scenario: Unpunished blunder
- **WHEN** the opponent's move took my win chance from 50 to 80 and my reply took it to 55
- **THEN** the position before my reply is a missed chance

#### Scenario: Punished
- **WHEN** the opponent's move took my win chance from 50 to 80 and my reply kept it at 78
- **THEN** the position is not a missed chance

### Requirement: Ordinary positions
The system SHALL pick, per game, at most 2 ordinary positions where my move lost less than 5 of win chance, from ply
16 on: the first eligible one, then the next eligible one at least 10 plies later. A position with a single legal
move, or where my move recaptures on the square of the opponent's capture just before, is not eligible.

#### Scenario: Two picks per game
- **WHEN** a game has eligible ordinary positions at plies 16, 18, 26 and 40
- **THEN** the positions at plies 16 and 26 are ordinary training positions

#### Scenario: Recapture
- **WHEN** the opponent captured on d5 and I recaptured on d5 without losing win chance
- **THEN** that position is not eligible

#### Scenario: Early move
- **WHEN** my move at ply 10 lost no win chance
- **THEN** it is not an ordinary position

### Requirement: Opening deviations
The system SHALL make an opening training position of each recent game reviewed as an opening `mistake`, at the
position before the deviating move, accepting exactly my enabled saved moves there in the review's repertoire; it
needs no engine analysis and is skipped when that repertoire no longer has such a move.

#### Scenario: Deviation
- **WHEN** a recent game was reviewed as `{ kind: mistake, ply: 4, expectedUci: f1b5 }`
- **THEN** the position after the game's first 4 plies is an opening training position whose solution is `f1b5`

#### Scenario: Move removed since
- **WHEN** the saved move at that position was deleted after the review
- **THEN** the position is not trained

### Requirement: One training position per board position
The system SHALL keep one training position per position (normalised EPD), preferring the kinds opening, missed
chance, blunder, ordinary in that order and, within a kind, the most recent game.

#### Scenario: Same mistake in two games
- **WHEN** two recent games deviated from the repertoire at the same position
- **THEN** one opening training position exists, showing the more recent game

### Requirement: Forcing lines
The system SHALL give blunders and missed chances a solution of up to 3 of my moves: after the best move, the engine's
best reply and my next best move are added while that move is the only good one (the second-best move gives at least
10 less win chance). Ordinary and opening positions ask a single move.

#### Scenario: Only move
- **WHEN** after my best move and the engine's reply the best move gives me 70 and the second-best 40
- **THEN** the reply and that move are added to the solution

#### Scenario: Several good moves
- **WHEN** at the next step the second-best move gives within 10 of the best
- **THEN** the solution ends after my first move

### Requirement: Analysis overview endpoint
The system SHALL answer `GET /api/train/overview` with `200` and `{ totalGames, analysedGames, duePuzzles, streak,
work }`; a game is analysed when every position is scored and every blunder, missed chance and ordinary position in
it has a stored line.

#### Scenario: Half analysed
- **WHEN** 4 recent games are stored and 2 of them have every position scored and every line stored
- **THEN** the overview reports `totalGames: 4, analysedGames: 2`

### Requirement: Analysis work
The system SHALL list as `work` only the newest game not analysed yet: its unscored positions as
`{ kind: "position", epd }` in game order or, once all are scored, its training positions without a stored line as
`{ kind: "line", epd, maxMoves }` (3 for blunders and missed chances, 1 for ordinary positions).

#### Scenario: Unscored positions first
- **WHEN** the newest game has 3 unscored positions
- **THEN** `work` holds exactly those 3 positions and no line

#### Scenario: Lines next
- **WHEN** every position of the newest game is scored and it has a blunder without a stored line
- **THEN** `work` is `[{ kind: "line", epd: <blunder position>, maxMoves: 3 }]`

#### Scenario: Nothing left
- **WHEN** every recent game is analysed
- **THEN** `work` is empty

### Requirement: Record a line endpoint
The system SHALL accept `POST /api/train/lines` with `{ epd, moves, scores }` (1 to 5 legal UCI moves alternating
mine and the engine's, starting with mine; one score per move of mine, from White's view), store it for the
normalised position replacing any earlier line, and answer `204`.

#### Scenario: Store a line
- **WHEN** a line of three moves with two scores is posted for a position
- **THEN** the response is `204` and that position's game counts as analysed once its other positions are done

#### Scenario: Illegal move
- **WHEN** a move of the line is illegal
- **THEN** the response is `400` with `{ error: "Illegal move" }` and nothing is stored

#### Scenario: Scores do not match
- **WHEN** three moves are posted with one score
- **THEN** the response is `400`

### Requirement: Spaced repetition per training position
The system SHALL keep one FSRS card per training position, at desired retention 0.9 without intra-day steps; a
position without a card is new and due now; a position is due when its due time is at or before now.

#### Scenario: New position
- **WHEN** a training position has never been answered
- **THEN** it counts in `duePuzzles`

#### Scenario: Not yet due
- **WHEN** a position was solved and is due in 3 days
- **THEN** it does not count in `duePuzzles`

### Requirement: Start a session endpoint
The system SHALL answer `POST /api/train/sessions` with `200` and `{ streak, puzzles }`: up to 10 due training
positions, about 3 blunders, 2 missed chances, 3 ordinary and 2 opening ones, filling a short kind from the other due
positions, in shuffled order.

#### Scenario: Full mix
- **WHEN** 5 positions of every kind are due
- **THEN** the session has 3 blunders, 2 missed chances, 3 ordinary and 2 opening positions

#### Scenario: Short kind
- **WHEN** no missed chance is due and 5 positions of every other kind are due
- **THEN** the session still has 10 positions

#### Scenario: Nothing due
- **WHEN** no training position is due
- **THEN** the response is `{ streak, puzzles: [] }`

### Requirement: Session order within a kind
The system SHALL take, within each kind, positions answered before (earliest due first) ahead of new positions (most
recent game first).

#### Scenario: Failed position comes back
- **WHEN** a blunder failed yesterday is due and 5 new blunders exist
- **THEN** the failed blunder is in the session

### Requirement: Session position content
The system SHALL describe each position with its id (the EPD), kind, the game (id, source, URL, played time, time
class, opponent name and rating), my side, the game moves leading to it in UCI, the move I played in UCI and SAN, the
solution, the best score at each of my solution moves, my accepted repertoire moves (opening only) and the scores of
the moves from the position whose result is scored.

#### Scenario: Blunder content
- **WHEN** a blunder at ply 23 of a Lichess blitz game against `rival` (1490) is in a session
- **THEN** it has `kind: "blunder"`, 23 moves in `line`, the played move, its stored solution and scores, and a
  `knownMoves` entry for the played move

### Requirement: Answer endpoint
The system SHALL accept `POST /api/train/answers` with `{ puzzleId, grade }` (`best`, `good`, `inaccuracy` or
`mistake`), review the position's card as FSRS Good for `best`/`good` and Again otherwise, log the answer and answer
`200` with `{ streak, dueAt }`; an invalid body or illegal position answers `400`.

#### Scenario: Solved new position
- **WHEN** a new position is answered `good` at 2026-12-01T12:00Z
- **THEN** it becomes due 2026-12-04T12:00Z

#### Scenario: Failed position
- **WHEN** a new position is answered `mistake` at 2026-12-01T12:00Z
- **THEN** it becomes due 2026-12-02T12:00Z

#### Scenario: Unknown grade
- **WHEN** the grade is `brilliant`
- **THEN** the response is `400`

### Requirement: Streak
The system SHALL report the streak as the number of consecutive solved answers (`best` or `good`) ending with the
latest answer, across sessions.

#### Scenario: Broken streak
- **WHEN** the answers were `good`, `mistake`, `best`, `good`
- **THEN** the streak is 2

### Requirement: Background analysis in the browser
The system SHALL, while the app is open and the browser engine can run, work through the overview's `work`: score
each position to depth 12 and store it through `POST /api/positions/evaluation` with `source: train` (so it never
replaces or stands in for the evaluation the builder, autofill and coverage use), compute each line to depth 16 and
store it through `POST /api/train/lines`, then load the overview again until no work is left.

#### Scenario: Analyse a game
- **WHEN** the overview lists 2 unscored positions
- **THEN** the browser engine searches both and posts one evaluation with `source: train` for each, then reloads the
  overview

#### Scenario: Train score counts for Train only
- **WHEN** a game position has been scored by Train's analysis only
- **THEN** the overview counts it as scored, and the builder's evaluation of that position still asks the cloud

#### Scenario: Resume after reload
- **WHEN** the app is reloaded halfway through a game
- **THEN** only the positions still unscored are searched

#### Scenario: Engine unavailable
- **WHEN** the browser cannot run the engine
- **THEN** no analysis runs and opening positions can still be trained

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

### Requirement: Analysis retries after a failure
The system SHALL stop the background analysis when storing a result fails and try again 30 seconds later.

#### Scenario: Server error
- **WHEN** storing an evaluation answers `500`
- **THEN** no further search starts until 30 seconds later

### Requirement: Train screen overview
The system SHALL show at `/games/train`, as the Train tab of the My games header, the analysis progress ("Analysed
<n>/<m> games" while games remain, "All <m> recent games analysed" after), the number of positions ready, the streak
and a "Start training" button, disabled when none is ready.

#### Scenario: Progress
- **WHEN** 34 of 100 recent games are analysed and 12 positions are due
- **THEN** the screen shows "Analysed 34/100 games" and "12 positions ready"

#### Scenario: No games
- **WHEN** there are no recent games
- **THEN** the screen shows "No games to train on yet" with a link to the Games tab (`/games`)

### Requirement: Position presentation
The system SHALL show each session position on a board oriented to my side, starting one ply before it and animating
the opponent's last move, with the same prompt "Find a good move" and "Position <i> of <n>" for every kind.

#### Scenario: Context move
- **WHEN** a position after the opponent's `…Nd4` is shown
- **THEN** the board first shows the position before `…Nd4`, then animates it and asks for my move

### Requirement: Move grading
The system SHALL grade my move as Best when it is the solution move or loses less than 1 of win chance against the
step's best score, Good below 5, Inaccuracy below 10 and Mistake otherwise; for opening positions an accepted
repertoire move is Best and any other move a Mistake. Best and Good solve the step.

#### Scenario: Good alternative
- **WHEN** the best move gives me 60 and my move 57
- **THEN** it is graded Good and the position is solved

#### Scenario: Inaccuracy
- **WHEN** the best move gives me 60 and my move 52
- **THEN** it is graded Inaccuracy and the position is failed

#### Scenario: Wrong opening move
- **WHEN** my repertoire plays `Bb5` and I play `Bc4` in an opening position
- **THEN** it is graded Mistake

### Requirement: Checking an unknown move
The system SHALL score a move whose result is not known by searching the resulting position with the browser engine
to depth 12, showing "Checking your move…" meanwhile; when the engine cannot run, the move is taken back with "This
move can't be checked here, try another one".

#### Scenario: Unknown move
- **WHEN** I play a move with no known score
- **THEN** "Checking your move…" is shown until the engine reaches depth 12, then the grade is shown

### Requirement: Forcing line play
The system SHALL, after a Best solution move with more solution moves left, animate the engine's reply and ask the
next move; a position is solved when every asked move is solved and failed at the first move that is not, ending
there. Playing an accepted move other than the solution move ends the position solved.

#### Scenario: Two-move line
- **WHEN** the solution is `d1h5 g7g6 h5e5` and I play `d1h5`
- **THEN** `…g6` is animated and I am asked for the next move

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
- **THEN** the analysis board shows the training position with my move and the refutation in its move list, showing
  the position after my move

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
