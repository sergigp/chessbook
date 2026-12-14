# game-analysis Specification

## Purpose
Analyses the user's stored online games with a server-side chess engine: scores every position, classifies and rates
the user's moves, explains flagged moves with engine facts, and exposes the result per game and in the game list.

## Requirements

### Requirement: Games queued for analysis
The system SHALL queue for analysis every stored game of the configured usernames played within the last 60 days that
has no analysis of the current analysis version, newest first. Older games are analysed only when requested.

#### Scenario: Backlog window
- **WHEN** games from 10 days ago and 90 days ago are stored and neither is analysed
- **THEN** only the 10-day-old game is queued

#### Scenario: Version bump
- **WHEN** a game was analysed by an older analysis version
- **THEN** it is queued again

### Requirement: Analysis runs in the background
The system SHALL analyse queued games one at a time on the server while it runs, without any open browser, and SHALL
start working within seconds of a sync storing new games.

#### Scenario: New games after a sync
- **WHEN** a sync stores 2 new games and no browser is open
- **THEN** both games end up analysed

### Requirement: Request a game's analysis
The system SHALL expose `POST /api/games/:gameId/analysis` answering `202` and moving the game to the front of the
queue (re-analysing it when `force=true`), and `404` with `{ error: "Game <id> not found" }` for an unknown game.

#### Scenario: Old game opened
- **WHEN** the analysis of a 90-day-old game is requested
- **THEN** it is the next game analysed

#### Scenario: Unknown game
- **WHEN** the game id is not stored
- **THEN** the response is `404`

### Requirement: Position scores
The system SHALL score each position of the game's main line, including the final one, at a fixed engine depth (16 by
default), recording a White-view score (centipawns or mate), White's win % and, for non-final positions, the best
move and up to 12 plies of principal variation. Checkmate, stalemate and drawn positions are scored without the
engine.

#### Scenario: Checkmate
- **WHEN** the final position is checkmate with Black mated
- **THEN** its White win % is 100 and no engine search runs for it

### Requirement: Win percentage
The system SHALL compute the win % of a centipawn score for the side to move as `50 + 50 × (2 / (1 + e^(−0.00368208 ×
cp)) − 1)` with cp clamped to ±1000, and 100 / 0 for a mate for / against the side to move.

#### Scenario: Equal
- **WHEN** the score is 0
- **THEN** the win % is 50

### Requirement: Move classification
The system SHALL classify each of my moves by the drop of my win % (best available before the move minus after it):
blunder ≥ B, mistake ≥ M, inaccuracy ≥ I, otherwise best when it is the engine move or the drop is ≤ 2, else good.
(I, M, B) = (5, 10, 15) × the skill factor clamp(1.75 − 0.0005 × elo, 0.5, 1.4) (rounded to 0.1), then × the speed
factor (bullet 1.15, blitz 1, rapid 0.9, classical 0.8, correspondence 0.75, rounded to 0.1 again).

#### Scenario: Blitz at 1500
- **WHEN** a 1500 blitz player's move drops their win % from 46 to 28
- **THEN** it is a blunder (thresholds 5 / 10 / 15)

#### Scenario: Rapid at 1176
- **WHEN** the skill factor is 1.162 and the game is rapid
- **THEN** the thresholds are 5.2 / 10.4 / 15.7

### Requirement: Skill used for thresholds
The system SHALL take the elo from my rating recorded in the game, lowered by 200 for Lichess games, and fall back to
the settings rating (lowered by 200 when the rating system is Lichess) when the game has none.

#### Scenario: Lichess game
- **WHEN** I was rated 1700 in a Lichess game
- **THEN** the elo used is 1500

### Requirement: Accuracy
The system SHALL give each move an accuracy of `103.1668 × e^(−0.04354 × drop) − 3.1669` clamped to 0–100 (drop
floored at 0), and each side Lichess's game accuracy, rounded to 0.1 (100 when it made no move): the mean of the
volatility-weighted mean and the harmonic mean of the side's move accuracies. Each move's weight is the population
standard deviation of White's win % over a window of positions, clamped to 0.5–12; the window is
clamp(⌊moves / 10⌋, 2, 8) positions, the first windows repeating the first one.

#### Scenario: Perfect move
- **WHEN** a move does not lower the mover's win %
- **THEN** its accuracy is 100

#### Scenario: Clean game
- **WHEN** neither side lowers its win % over 20 moves
- **THEN** both sides' accuracy is 100

#### Scenario: One blunder after a clean game
- **WHEN** 20 moves keep White's evaluation at +0.15 and White's 21st move drops it to −9
- **THEN** White's accuracy is within 5 of 50 (Lichess's reference) and Black's is 100

#### Scenario: Mediocre moves throughout
- **WHEN** every move of both sides loses 1.5 pawns for 100 moves
- **THEN** each side's accuracy is within 8 of 54 (Lichess's reference)

#### Scenario: Analysis made with the mean
- **WHEN** a game was analysed before this change
- **THEN** it is redone like any analysis of an older analysis version: queued again when played within the backlog
  window or requested

### Requirement: Think time
The system SHALL, when the PGN has `[%clk]` comments, record for each of my moves the clock left and the seconds spent
(clock before, i.e. after my previous move or the base time for my first move, minus clock after, plus the increment;
absent when negative).

#### Scenario: 10+0 game
- **WHEN** my clock reads 9:58 after move 1 and 9:45 after move 2
- **THEN** move 2 took 13 seconds

### Requirement: Mistake facts
The system SHALL, for each of my inaccuracies, mistakes and blunders, record: the best move and its line (SAN, up to
8 plies), the other moves within 5 win % of the best (up to 2, from a 3-line search), whether the best move was the
only good move (next best ≥ 15 win % worse), the refutation of my move (SAN, up to 6 plies) and a reason when the
lines prove one (allows mate in N, missed mate in N, loses / missed winning a piece, the exchange or pawns).

#### Scenario: Hanging bishop
- **WHEN** 10…O-O lets White win the d6 bishop with 11.Nb5
- **THEN** the facts hold the refutation starting `11.Nb5`, the best move `a6` and the reason "Loses a bishop"

### Requirement: Game analysis endpoint
The system SHALL expose `GET /api/games/:gameId/analysis` returning `200` with the status (`none` for a game outside the
backlog nobody asked to analyse, `queued`, `analysing`, `done`, `failed`) and, when done: both accuracies, error counts per side, every ply (SAN, UCI, White score and
win %, best move, classification of every move, accuracy for my moves, clock and time spent) and my flagged moves with their
facts; `404` for an unknown game.

#### Scenario: Not analysed yet
- **WHEN** the game is still queued
- **THEN** the response is `200` with `{ status: "queued" }`

#### Scenario: Both sides classified
- **WHEN** the analysis of a game I played as White is done
- **THEN** every ply of the response has a classification, Black's included, and only White's plies have an accuracy

### Requirement: Analysis in the game list
The system SHALL add to each `GET /api/games` item an `analysis` with its status and, when done, my accuracy, the
opponent's accuracy and my blunder, mistake and inaccuracy counts; games outside the backlog never requested have no
`analysis`.

#### Scenario: Analysed game
- **WHEN** a game is analysed with my accuracy 91 and 1 blunder, 2 mistakes, 3 inaccuracies
- **THEN** its item has `analysis: { status: "done", accuracy: 91, opponentAccuracy: 86.9, blunders: 1, mistakes: 2,
  inaccuracies: 3 }`

### Requirement: Failed analysis
The system SHALL mark a game whose analysis fails (engine unavailable, timeout, unreadable PGN) as `failed`, continue
with the next game, and retry failed games at most once per hour.

#### Scenario: Engine crash
- **WHEN** the engine dies while analysing a game
- **THEN** the game is `failed`, the engine is restarted and the next game is analysed

### Requirement: Analysis status endpoint
The system SHALL expose `GET /api/analysis/status` returning `200` with the engine in use (`native` or `wasm`, or
`none`), the number of queued games and the game being analysed, if any.

#### Scenario: Idle
- **WHEN** every game in the window is analysed
- **THEN** the response has `queued: 0` and no current game

### Requirement: Opponent move classification
The system SHALL classify each opponent move when it serves a stored analysis, with the rule of "Move classification"
applied to the opponent: the drop of the opponent's win % (from the stored White win % before and after the move),
the opponent's rating for the thresholds, and best when the move is the stored best move. Stored analyses are not
redone for it.

#### Scenario: Opponent blunder
- **WHEN** a stored blitz analysis has White win % 40 before Black's move and 70 after it, and Black is rated 1500
- **THEN** the response classifies Black's move as a blunder (Black's win % dropped from 60 to 30, thresholds 5 / 10 / 15)

#### Scenario: Opponent plays the engine move
- **WHEN** the opponent's move is the stored best move of the position before it and its win % drops by 3
- **THEN** it is classified as best

#### Scenario: Analysis stored before this change
- **WHEN** a game analysed by the current analysis version before this change is read
- **THEN** its opponent moves are classified without the game being analysed again
