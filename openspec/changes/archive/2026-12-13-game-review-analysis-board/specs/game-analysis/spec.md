# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
