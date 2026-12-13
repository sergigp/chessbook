## ADDED Requirements

### Requirement: Common moves endpoint

The system SHALL expose `GET /api/positions/explorer?line=<uci,...>` returning `{ moves, pending }`: the Lichess
explorer moves of the user's rating band at the reached position, each `{ uci, san, games, results }` (results from
White's view), with games, most played first. It answers from the cache, else waits for Lichess within the network
budget; past it `moves` is empty, the fetch goes on in the background and `pending` says so.

#### Scenario: Cached position

- **WHEN** the band data of the position after `e2e4` is cached with `e7e5` (1,200 games) and `c7c5` (900)
- **THEN** the response is 200 with `moves` `e7e5` then `c7c5`, each with its SAN, games and results, and
  `pending: false`

#### Scenario: Moves without games dropped

- **WHEN** the explorer lists a move with 0 games
- **THEN** that move is not in `moves`

#### Scenario: Not cached in time

- **WHEN** the position is not cached and Lichess does not answer within the network budget
- **THEN** the response is 200 with `moves: []` and `pending: true`, and the position is fetched in the background

#### Scenario: Unknown position

- **WHEN** Lichess answers the position with no games
- **THEN** the response is 200 with `moves: []` and `pending: false`

#### Scenario: Illegal line

- **WHEN** the line is illegal
- **THEN** the response is 400 with `{ "error": "Illegal line" }`
