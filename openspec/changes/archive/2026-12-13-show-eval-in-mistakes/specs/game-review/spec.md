## MODIFIED Requirements

### Requirement: Mistakes list

The game page SHALL list my flagged moves in game order with the piece moved, the move, the classification and the
engine evaluation before and after the move, in pawns from White's point of view with one decimal and mates as "M3" /
"−M2" ("blunder +0.8 → −2.3"); when the analysis lacks the evaluation of either position the label shows the win-%
drop instead ("blunder −18.3"). Selecting one shows the position before the move with a red arrow for my move and a
green one for the best move, its explanation (coach text, else the deterministic facts: reason, best line, refutation)
and "Show on board" to step through the refutation.

#### Scenario: Select a blunder

- **WHEN** I select "10… O-O blunder +0.8 → −2.3"
- **THEN** the board shows the position before 10…O-O with both arrows and the explanation of 10…O-O

#### Scenario: Blunder into a mate

- **WHEN** my move turns a position evaluated +1.2 into mate in 2 for Black
- **THEN** its label reads "blunder +1.2 → −M2"

#### Scenario: Evaluation missing

- **WHEN** the analysis has no score for the position after my blunder (win 52.4% → 34.1%)
- **THEN** its label reads "blunder −18.3"

#### Scenario: Inaccuracy without coach text

- **WHEN** I select an inaccuracy and the coach is available
- **THEN** its facts are shown with an "Explain" action that asks the coach for it
