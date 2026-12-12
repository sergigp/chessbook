## MODIFIED Requirements

### Requirement: Lichess game export

The system SHALL fetch Lichess games from `/api/games/user/<username>` as NDJSON with the PGN embedded, without
openings or clocks but with evals (so games analysed on Lichess carry `%eval` annotations), passing `max` and, on
incremental syncs, `since` (epoch milliseconds, 30 days before the given date) with ascending date order
(`sort=dateAsc`), and sending the configured Lichess token as a bearer token when present. A full page is followed by
a page from the creation time of its last game.

#### Scenario: Request shape

- **WHEN** games of `Me` are requested with `max: 100` and a token is configured
- **THEN** the request is `/api/games/user/Me?max=100&pgnInJson=true&opening=false&clocks=false&evals=true` with
  `Accept: application/x-ndjson` and `Authorization: Bearer <token>`

#### Scenario: Incremental request

- **WHEN** games of `Me` are requested with `max: 5` since 2026-11-29T10:05:00Z
- **THEN** the request adds `since=<epoch ms of 2026-10-30T10:05:00Z>&sort=dateAsc`

#### Scenario: Paging past stored games

- **WHEN** games are requested with `max: 2` and the first page holds only stored games
- **THEN** the source requests the next page from the creation time of the last game, until it has 2 games that are
  not stored or a page holds fewer than 2 games

#### Scenario: Unknown player

- **WHEN** Lichess answers `404`
- **THEN** the source fails with "Lichess player <username> not found"

#### Scenario: Server error

- **WHEN** Lichess answers any other non-success status
- **THEN** the source fails with "Lichess responded <status>"

#### Scenario: Annotated game

- **WHEN** a returned game was analysed on Lichess
- **THEN** its stored PGN keeps the `[%eval …]` comments
