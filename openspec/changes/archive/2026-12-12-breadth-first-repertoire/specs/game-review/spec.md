## MODIFIED Requirements

### Requirement: Needed position
The system SHALL deem a position needed when it is reached after fewer than 2 × the repertoire's line depth plies (or the global one when the repertoire has none) and its incidence, the product of the explorer share of every opponent move up to and including the one reaching it, is at least the repertoire's coverage threshold (or the global one when the repertoire has none); explorer data is read only from cache, for the user's rating band.

#### Scenario: Common unprepared reply
- **WHEN** the repertoire has `1.e4 e5 2.Nf3`, explorer data after `1.e4` gives `c5` 40 of 91 games and the game went
  `1.e4 c5`
- **THEN** the review is `{ kind: gap, ply: 1 }`

#### Scenario: Rare reply
- **WHEN** `a5` was played in 1 of 1000 explorer games and the game went `1.e4 a5`
- **THEN** the review is `{ kind: none, ply: 1 }`

#### Scenario: Novelty past the line depth
- **WHEN** the line depth is 1, the repertoire has `1.e4 e5 2.Nf3 Nc6`, and the game went `1.e4 e5 2.Nf3 d6` with
  `d6` common in the explorer
- **THEN** the review is `{ kind: none, ply: 3 }`

### Requirement: Unknown incidence
The system SHALL, when any opponent move share along the line is unknown, deem the position needed only if it is
reached before ply 16 and within the line depth.

#### Scenario: Early novelty without explorer data
- **WHEN** a Black repertoire covers only `1.e4 c5`, the game started `1.d4` and nothing is cached for the start
  position
- **THEN** the review is `{ kind: gap, ply: 0 }`

#### Scenario: Late novelty without explorer data
- **WHEN** the unknown novelty happens at ply 16 or later
- **THEN** the review kind is `none`
