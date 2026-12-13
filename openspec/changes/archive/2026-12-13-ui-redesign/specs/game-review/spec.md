## MODIFIED Requirements

### Requirement: Only games of the configured usernames count
The system SHALL review, list (in the game list and as mistakes or gaps), report performance for and build
repertoires from only the stored games played by the currently configured username of their source (compared
case-insensitively). Stored games of other usernames, or of a source with no configured username, are kept but
ignored.

#### Scenario: Username changed
- **WHEN** a mistake game of the Chess.com username `old` is stored and the Chess.com username is changed to `new`
- **THEN** the game list, the review list, the performance report and import from games no longer use that game

#### Scenario: Username restored
- **WHEN** the Chess.com username is changed back to `old`
- **THEN** that game counts again

## ADDED Requirements

### Requirement: Game list endpoint
The system SHALL expose `GET /api/games` returning `200` with every stored game of the configured usernames, newest
first (latest `playedAt`, then id descending), whatever its review.

#### Scenario: Every game
- **WHEN** a mistake game, a gap game, a game that stayed in the repertoire and a game with no repertoire of my side
  are stored
- **THEN** all four are listed, newest first

#### Scenario: No games
- **WHEN** no game is stored
- **THEN** the response is `200` with `[]`

### Requirement: Game list item content
The system SHALL describe each listed game with game id, source, URL, played time, my side, opponent name and rating
(when known), my result (`win`/`loss`/`draw`), the deepest known opening name along the whole game (when any), every
move in UCI and SAN, and `offBook`: where the game left its best-matching repertoire, absent when no repertoire of my
side reviewed it.

#### Scenario: Mistake
- **WHEN** the game `1.e4 e5 2.Bc4` was reviewed as a mistake at ply 2 against the White repertoire `w1` expecting
  `g1f3`
- **THEN** `offBook` is `{kind: "mistake", repertoireId: "w1", ply: 2, expectedUci: "g1f3", expectedSan: "Nf3"}`

#### Scenario: Gap
- **WHEN** the game was reviewed as a gap at ply 1
- **THEN** `offBook` is `{kind: "gap", repertoireId, ply: 1}`

#### Scenario: Left the repertoire without a mistake or gap
- **WHEN** the review is `none` with a ply (my turn with no saved move, or a rare opponent move)
- **THEN** `offBook` is `{kind: "left", repertoireId, ply}`

#### Scenario: Stayed in the repertoire
- **WHEN** the review is `none` without a ply
- **THEN** `offBook` is `{kind: "in-book", repertoireId}`

#### Scenario: Not reviewed
- **WHEN** no repertoire of my side has moves
- **THEN** the item has no `offBook`

### Requirement: My games screen
The system SHALL show at `/games`, under a "My games" header with the connected accounts, the number of games, a "Sync
now" button and tabs Games and Train (with the positions ready when above 0), a table of the games with columns
Opponent, Result, Opening, Where it went off-book and Date, each row with a "Review" link to its game page; 20 rows
show at first, "Show more" adds 20, and "Showing X of Y" counts them.

#### Scenario: Off-book wording
- **WHEN** rows are a mistake (2…e6 played, g6 saved), a gap (opponent's 2…Bf5), a game left at 3.Nf3, one that
  stayed in book and one with no repertoire of my side
- **THEN** they read "You played 2…e6, repertoire says g6", "Opponent played 2…Bf5, no answer saved", "Left book at
  3.Nf3", "Stayed in book" and "No White repertoire"

#### Scenario: More rows
- **WHEN** 42 games match
- **THEN** 20 rows and "Showing 20 of 42" are shown, and "Show more" shows 40

#### Scenario: No games
- **WHEN** an account is connected and no game is synced
- **THEN** "No games synced yet" is shown with a "Sync now" button

### Requirement: Game filters
The games table SHALL offer kind chips "All N", "Left repertoire N" (mistakes) and "Hit a gap N" (counts over every
game) and side chips "White" and "Black" (pressing the pressed one clears it); kind and side combine and are kept in
the URL as `filter=mistake|gap` and `side=white|black`.

#### Scenario: Filter from a link
- **WHEN** the user opens `/games?filter=gap&side=black`
- **THEN** only gap games played as Black are listed, "Hit a gap" and "Black" are pressed

#### Scenario: Nothing matches
- **WHEN** no game matches the filters
- **THEN** "No games match these filters." is shown

### Requirement: Review the fixes
The games screen SHALL show "Review the N fixes" linking to `/openings/practice?all=true` when N games left the
repertoire with a mistake (their expected moves are already due).

#### Scenario: Mistakes found
- **WHEN** 42 listed games are mistakes
- **THEN** "Review the 42 fixes" links to `/openings/practice?all=true`

### Requirement: Game page
The system SHALL show at `/games/:gameId` "vs <opponent> (<rating>)", the result, date, opening name and off-book
wording, a read-only board oriented to my side with the game's move list (clicking a move shows its position), a link
"Open on Lichess" or "Open on Chess.com", and a "My games" back link to the list with the filters it came from.

#### Scenario: Mistake
- **WHEN** the game page of a mistake at `2…e6` (repertoire `g6`) opens
- **THEN** the board shows the position before `2…e6` with a red arrow for e6 and a green one for g6, and "Practice
  this line" opens `/openings/<repertoire>/practice?all=true&line=<moves before 2…e6>`

#### Scenario: Gap
- **WHEN** the game page of a gap at the opponent's `2…Bf5` opens
- **THEN** the board shows the position after `2…Bf5` and "Build from here" opens the builder of that repertoire at
  the line including `2…Bf5`

#### Scenario: In book
- **WHEN** the game stayed in book, or no repertoire reviewed it
- **THEN** the board shows the final position and neither action is offered

#### Scenario: Back keeps the filter
- **WHEN** the user opened the game from `/games?filter=gap` and clicks "My games"
- **THEN** `/games?filter=gap` opens

#### Scenario: Unknown game
- **WHEN** no listed game has that id
- **THEN** "Game not found" is shown with a "Back to My games" action

## REMOVED Requirements

### Requirement: Games screen tabs
**Reason**: The games screen becomes one filterable table of every game.
**Migration**: See "My games screen" and "Game filters".

### Requirement: Mistakes tab
**Reason**: Mistakes are a filter of the table ("Left repertoire") and open on the game page.
**Migration**: `/games?filter=mistake`; the board with arrows is on `/games/:gameId`.

### Requirement: Gaps tab
**Reason**: Gaps are a filter of the table ("Hit a gap"); the merged gap rows and their incidence are dropped.
**Migration**: `/games?filter=gap`; "Build from here" on the game page adds a response; the biggest gaps by incidence
are on the Openings overview.

### Requirement: Performance tab
**Reason**: The per-opening performance tab is dropped from the UI; repertoire quality is on the Openings overview.
**Migration**: None in the UI; `GET /api/games/performance` stays.
