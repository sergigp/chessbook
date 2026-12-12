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
move) with background analysis; such a search interrupts a background one, which restarts once the engine is free.

#### Scenario: Builder open during analysis
- **WHEN** the builder starts evaluating a position while a game is being analysed
- **THEN** the builder's search runs at once and the interrupted position is searched again afterwards

### Requirement: Analysis retries after a failure
The system SHALL stop the background analysis when storing a result fails and try again 30 seconds later.

#### Scenario: Server error
- **WHEN** storing an evaluation answers `500`
- **THEN** no further search starts until 30 seconds later

### Requirement: Train screen overview
The system SHALL show at `/train` the analysis progress ("Analysed <n>/<m> games" while games remain, "All <m> recent
games analysed" after), the number of positions ready, the streak and a "Start training" button, disabled when none
is ready.

#### Scenario: Progress
- **WHEN** 34 of 100 recent games are analysed and 12 positions are due
- **THEN** the screen shows "Analysed 34/100 games" and "12 positions ready"

#### Scenario: No games
- **WHEN** there are no recent games
- **THEN** the screen shows "No games to train on yet" with a link to My games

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
time control, a link to open the game on its site, and a "Next position" button; then it sends the answer.

#### Scenario: Failed blunder
- **WHEN** I fail a blunder from a Lichess blitz game against `rival` on Nov 28
- **THEN** "Mistake", "Best move: Nf3", "In the game you played Bxe5 vs rival (1490) · Nov 28 · blitz" and a link
  "Open the game on Lichess" are shown and `POST /api/train/answers` is sent with `grade: "mistake"`

### Requirement: Session streak and summary
The system SHALL show the streak during the session, updated after each answer, and at the end "Solved <s> of <n>"
with a "Train again" button that starts a new session.

#### Scenario: End of session
- **WHEN** I solve 7 of 10 positions
- **THEN** "Solved 7 of 10" and the current streak are shown
