## MODIFIED Requirements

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
