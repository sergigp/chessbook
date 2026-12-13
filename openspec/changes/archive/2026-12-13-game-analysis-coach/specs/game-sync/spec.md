# Spec Delta

## MODIFIED Requirements

### Requirement: Lichess game export

The system SHALL fetch Lichess games from `/api/games/user/<username>` as NDJSON with the PGN embedded, without
openings or clocks but with evals (so games analysed on Lichess carry `%eval` annotations), passing `max` and, on
incremental syncs, `since` (epoch milliseconds, 30 days before the given date) with ascending date order
(`sort=dateAsc`), and sending the configured Lichess token as a bearer token when present. A full page is followed by
a page from the creation time of its last game.

#### Scenario: Request shape

- **WHEN** games of `Me` are requested with `max: 100` and a token is configured
- **THEN** the request is `/api/games/user/Me?max=100&pgnInJson=true&opening=false&clocks=true&evals=true` with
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

## ADDED Requirements

### Requirement: Scheduled sync
The system SHALL, while the server runs and at least one username is configured, sync every `autoSyncMinutes`
minutes (setting; 0 disables it), starting one interval after start-up, skipping a run while a sync is in progress, and
queue the new games for analysis after each sync.

#### Scenario: Hourly sync
- **WHEN** `autoSyncMinutes` is 60 and the server has run for 2 hours with no browser open
- **THEN** two syncs have run and their new games are analysed

#### Scenario: Disabled
- **WHEN** `autoSyncMinutes` is 0
- **THEN** games are only synced with "Sync now"

#### Scenario: Interval changed
- **WHEN** the setting changes from 60 to 15
- **THEN** the next sync is scheduled 15 minutes after the change
