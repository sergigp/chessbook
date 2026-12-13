## MODIFIED Requirements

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
