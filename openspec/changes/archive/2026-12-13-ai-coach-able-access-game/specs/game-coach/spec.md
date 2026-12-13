# Spec Delta

## ADDED Requirements

### Requirement: Think time in the game chat
The system SHALL ground every `POST /api/games/:gameId/chat` answer also in my think time when the game's PGN has
`[%clk]` comments, analysed or not: per move of mine its time spent and clock left, my three longest thinks (longest
first, earlier move on a tie), my average time per move and the clock left after my last move. A game without
`[%clk]` comments sends no think time.

#### Scenario: Where did I spend my time
- **WHEN** I ask "where did I spend most of my time?" about a synced Chess.com 3+0 game where my clock read 2:58,
  2:45 and 1:25 after my first three moves
- **THEN** the prompt states my moves took 2s, 13s and 1m20s with 2m58s, 2m45s and 1m25s left, my longest thinks
  starting with the third move, an average of 32s and 1m25s left after my last move

#### Scenario: Unknown time control
- **WHEN** the game has `[%clk]` comments but no usable `TimeControl` header
- **THEN** my first move is listed with its clock left and no time spent, and it is left out of the longest thinks
  and the average

#### Scenario: Game without clocks
- **WHEN** I chat about a game whose PGN has no `[%clk]` comments
- **THEN** the prompt holds no think time
