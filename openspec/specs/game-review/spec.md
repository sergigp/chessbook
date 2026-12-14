# game-review Specification

## Purpose

Compares the user's stored online games with their repertoires to find where each game left the repertoire: a
mistake (the user deviated from a saved move) or a gap (the opponent played a move common enough to need an answer
the repertoire lacks). Exposes the review list, win/draw/loss performance per repertoire line, building a repertoire
from the most played moves of the games, and the games screen that presents all of this.

## Requirements

### Requirement: Reviews are recomputed on every sync

The system SHALL re-review every stored game at the end of each sync, store the new review only when it differs
(repertoire, kind, ply or expected move), and count in the sync report only reviews that changed to `mistake` or
`gap`.

#### Scenario: Unchanged review

- **WHEN** a stored game already has the review the current repertoires produce
- **THEN** a later sync leaves it untouched and reports `mistakes: 0, gaps: 0`

#### Scenario: Repertoire edited between syncs

- **WHEN** repertoire moves change and no sync runs
- **THEN** stored reviews keep their previous outcome until the next sync

### Requirement: Matching repertoire

The system SHALL review a game only against repertoires of the side the user played that have at least one enabled
own move, and pick the one the game followed for the most plies (the first one on ties); a game with no such
repertoire has no review.

#### Scenario: Longest followed repertoire

- **WHEN** two White repertoires exist, one with `1.d4` and one with `1.e4 e5 2.Nf3 Nc6 3.Bb5`, and the game went
  `1.e4 e5 2.Nf3 Nc6 3.Bc4`
- **THEN** the game is reviewed against the second one as a mistake at ply 4 expecting `f1b5`

#### Scenario: No repertoire for my side

- **WHEN** the user played Black and only White repertoires exist
- **THEN** the game has no review

### Requirement: Following the repertoire

The system SHALL walk the game's main line from the standard start, stopping at the first illegal move, and treat it
as inside the repertoire while each of my moves is one of my enabled saved moves in that position and each opponent
move reaches a position where I have an enabled saved move (by position, so transpositions count).

#### Scenario: Whole game inside

- **WHEN** every ply of the game stays inside the repertoire
- **THEN** the review has kind `none` and no ply

### Requirement: Mistake detection

The system SHALL classify a game as `mistake` at the first ply where, at my turn in a position with saved moves, I
played none of them, recording that ply and the first saved move as the expected move.

#### Scenario: Wrong move

- **WHEN** the White repertoire has `1.e4 e5 2.Nf3` and the game went `1.e4 e5 2.Bc4`
- **THEN** the review is `{ kind: mistake, ply: 2, expectedUci: g1f3 }`

### Requirement: Expected move due after a mistake

The system SHALL make the practice card of the expected saved move due now whenever a game's review newly becomes a
mistake.

#### Scenario: Card due in the future

- **WHEN** a sync finds a new mistake whose expected move's card is due on 2026-12-20
- **THEN** that card's due time becomes the current time

### Requirement: Leaving the repertoire on my turn

The system SHALL classify a game as `none` at the first ply where it is my turn in a position without any saved move
of mine.

#### Scenario: White repertoire without a first move

- **WHEN** the matched repertoire has no own move from the start position
- **THEN** the review is kind `none` at ply 0

### Requirement: Gap detection

The system SHALL, when an opponent move reaches a position where I have no saved move, classify the game as `gap` at
that ply if the position is needed and as `none` otherwise.

#### Scenario: Unneeded novelty

- **WHEN** the opponent's unprepared move reaches a position that is not needed
- **THEN** the review is kind `none` at that ply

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

### Requirement: Review list endpoint

The system SHALL expose `GET /api/games/review?kind=<mistake|gap>` returning `200` with the stored games whose review
is a mistake or gap at a ply, newest first, optionally filtered by kind; an unknown kind answers `400`.

#### Scenario: Both kinds

- **WHEN** a mistake game from 2026-11-02, a gap game from 2026-11-03 and a `none` game are stored
- **THEN** the list holds the gap then the mistake, and not the `none` game

#### Scenario: Filter

- **WHEN** `kind=mistake`
- **THEN** only mistakes are listed

#### Scenario: Unknown kind

- **WHEN** `kind=blunder`
- **THEN** the response is `400`

### Requirement: Review item content

The system SHALL describe each listed game with game id, source, URL, played time, my side, opponent name and rating
(when known), my result (`win`/`loss`/`draw`), repertoire id, kind, the line before the deviation in UCI and SAN, the
played move in UCI and SAN, the expected move in UCI and SAN for mistakes, the incidence for gaps (computed at list
time from cached explorer data, absent when unknown) and the name of the deepest known opening along the line up to
and including the played move.

#### Scenario: Gap item

- **WHEN** the gap game `1.e4 c5` (lost as White against a 1400 opponent) is listed and the explorer gives `c5` 40%
- **THEN** the item has `line: [e2e4]`, `playedUci: c7c5`, `playedSan: c5`, `incidence: 0.4`,
  `opponentRating: 1400`, `result: loss` and `openingName: "Sicilian Defense"`

### Requirement: Performance endpoint

The system SHALL expose `GET /api/games/performance` returning `200` with win/draw/loss statistics of reviewed games:
each reviewed game is reduced to the plies it played inside its repertoire (all plies when it never left), grouped
per side by position, and assigned to the deepest position it reached that at least 3 not-yet-assigned games share;
games that fit no such group are left out and unreviewed games are ignored.

#### Scenario: Deepest shared position

- **WHEN** three White games followed the Ruy Lopez to `3.Bb5`, one followed `1.e4 e5 2.Nf3` and two left at
  `1.e4 c5`
- **THEN** the report has a Ruy Lopez group with 3 games and a `1.e4` group with the other 3 games

### Requirement: Performance entry content

The system SHALL give each performance group its side, the line to the position in UCI and SAN (taken from the newest
game in the group's position), the opening name when known, the number of games, wins, draws and losses from my
point of view, and a score of `(wins + draws / 2) / games`, sorted by games descending then by line length
descending.

#### Scenario: Score

- **WHEN** a group has 1 win, 1 draw and 1 loss
- **THEN** its score is `0.5`

### Requirement: Import a repertoire from games endpoint

The system SHALL expose `POST /api/games/import-repertoire` with `{ repertoireId, source?: "lichess"|"chesscom"|"all"
(default "all"), minGames?: integer 1..1000 (default 3) }`, answering `200` with `{ added, removed: 0 }`, `404` with
`{ error: "Repertoire <id> not found" }` for an unknown repertoire, and `400` for an invalid body.

#### Scenario: Unknown repertoire

- **WHEN** `repertoireId` is `missing`
- **THEN** the response is `404` with `{ error: "Repertoire missing not found" }`

#### Scenario: Invalid minimum

- **WHEN** `minGames` is `0`
- **THEN** the response is `400`

### Requirement: Repertoire built from most played moves

The system SHALL count, per position, in how many distinct games each move was played within the first 20 plies (a
repeat inside one game counts once), over the stored games of the repertoire's side and requested source, then walk
from the start up to 20 plies deep, visiting each position once: at my turn it adds my single most played move (ties
by UCI order), at the opponent's turn every reply, each only if played in at least `minGames` games.

#### Scenario: Default minimum

- **WHEN** a White repertoire holds `1.e4` and five White games went `1.e4 e5 2.Nf3 Nc6 3.Bc4`, `…3.Bb5`, `…3.d4`,
  `1.e4 c5 2.Nf3` and `1.e4 e5 2.Bc4`
- **THEN** `e7e5`, `g1f3` and `b8c6` are added (`added: 3`) and nothing after `2…Nc6`

#### Scenario: One source with a custom minimum

- **WHEN** a Black repertoire is built from Lichess only with `minGames: 2` and two Lichess games went `1.d4 Nf6`
  while three Chess.com games went `1.d4 d5`
- **THEN** `d2d4` (opponent) and `g8f6` (mine) are added

#### Scenario: Nothing new

- **WHEN** no move reaches the minimum
- **THEN** the response is `{ added: 0, removed: 0 }`

#### Scenario: Repetition inside one game

- **WHEN** an empty White repertoire is built with the default minimum from a single game that went
  `1.Nf3 Nf6 2.Ng1 Ng8` three times
- **THEN** nothing is added (`added: 0`)

### Requirement: Imported moves

The system SHALL skip moves already in the repertoire (same position and move) while still walking through them, and
store the other chosen moves as enabled, imported, and marked as mine or the opponent's. At my turn in a position where
the repertoire already has an own move (enabled or disabled), the system SHALL add no other own move and SHALL walk on
only through the stored own moves played at least `minGames` times.

#### Scenario: Stored first move

- **WHEN** the repertoire already holds `1.e4` and games repeat it
- **THEN** `1.e4` is not added again but the replies after it are

#### Scenario: Different own move already stored

- **WHEN** a White repertoire holds `1.e4 e5 2.Nf3` and three games went `1.e4 e5 2.Bc4 Nf6`
- **THEN** nothing is added (`added: 0`): neither `2.Bc4` nor the reply `2…Nf6`

### Requirement: Import from games in repertoire settings

The system SHALL let the user import moves from their online games from the repertoire settings, using all sources
and a minimum of 3 games, and report "Added <n> move(s) from your games" or, when nothing was added, "No new moves:
sync your games first, or you already have them all".

#### Scenario: Nothing to add

- **WHEN** the import adds no moves
- **THEN** a neutral toast suggests syncing games first

### Requirement: Ratings detection in rating fields

The system SHALL let the user detect their Chess.com rating, choosing the first available of rapid, blitz, classical,
bullet and setting the Chess.com rating system and that time control, or showing "No rated games found on Chess.com."
when none is available.

#### Scenario: Rapid and blitz available

- **WHEN** detection returns rapid 1190 and blitz 773
- **THEN** the rating 1190 with time control rapid is applied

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
side reviewed it. Each item SHALL also carry `myRating` (when known), `clockControl` `{baseSeconds, incrementSeconds}`
from the PGN's `TimeControl` (absent for none, `-`, `?` or correspondence), `ending` (how the game ended, when known)
and `clocks`: one entry per ply `{clock, spent}` in seconds for both sides, absent when the PGN has no `%clk`.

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

#### Scenario: Ratings of both players

- **WHEN** I played White rated 1209 against a Black player rated 1176
- **THEN** `myRating` is 1209 and `opponentRating` is 1176

#### Scenario: Clocks of both sides

- **WHEN** the PGN of a `TimeControl "600+5"` game reads `1. e4 {[%clk 0:10:00]} 1... e5 {[%clk 0:09:58]} 2. Nf3
{[%clk 0:09:50]}`
- **THEN** `clockControl` is `{baseSeconds: 600, incrementSeconds: 5}` and `clocks` is `[{clock: 600, spent: 5},
{clock: 598, spent: 7}, {clock: 590, spent: 15}]`

#### Scenario: Clock reading missing on one move

- **WHEN** the PGN has `%clk` on every move but the 3rd
- **THEN** the 3rd entry of `clocks` is `{}` and the 5th has a clock and no time spent

#### Scenario: No clocks

- **WHEN** the PGN has no `%clk` and no `TimeControl`
- **THEN** the item has neither `clocks` nor `clockControl`

#### Scenario: Chess.com ending

- **WHEN** the PGN's `Termination` is "hero won by resignation", "hero won on time", "hero won by abandonment",
  "Game drawn by agreement", "Game drawn by repetition", "Game drawn by stalemate", "Game drawn by insufficient
  material", "Game drawn by timeout vs insufficient material" or "Game drawn by 50-move rule"
- **THEN** `ending` is `resignation`, `time`, `abandonment`, `agreement`, `repetition`, `stalemate`,
  `insufficient-material`, `insufficient-material` or `fifty-move-rule`

#### Scenario: Ending read from the final position

- **WHEN** the `Termination` is "Normal", missing or unknown and the final position is checkmate, stalemate or
  insufficient material
- **THEN** `ending` is `checkmate`, `stalemate` or `insufficient-material`

#### Scenario: Decisive game ended normally without mate

- **WHEN** the `Termination` is "Normal" and the game was won without a mate on the board
- **THEN** `ending` is `resignation`

#### Scenario: Lichess time and abandonment

- **WHEN** the `Termination` is "Time forfeit" or "Abandoned"
- **THEN** `ending` is `time` or `abandonment`

#### Scenario: Draw of unknown kind

- **WHEN** the `Termination` is "Normal", the game is drawn and the final position is neither stalemate nor
  insufficient material
- **THEN** the item has no `ending`

### Requirement: My games screen

The system SHALL show at `/games`, under a "My games" header with the connected accounts, the number of games, a "Sync
now" button and tabs Games and Train (with the positions ready when above 0), a table of the games with columns
White, Black, Result, Accuracy, Opening and Date, each row with a "Review" link to its game page; clicking anywhere on
a row opens its game page like the link; 20 rows show at first, "Show more" adds 20, and "Showing X of Y" counts them.
The White and Black cells show each player's name and rating: the opponent's name, and for me my username on the
game's site ("You" when none is set). The page has no fixed maximum width: it fills the space beside the app sidebar.

#### Scenario: Players by colour

- **WHEN** I played White as `hero` (1500) on Lichess against `magnus` (1620), and Black on Chess.com as `herocc`
  (1480) against `bob` (1510)
- **THEN** the first row shows `hero 1500` under White and `magnus 1620` under Black, the second `bob 1510` under White
  and `herocc 1480` under Black

#### Scenario: No username for the game's site

- **WHEN** a Lichess game is listed and no Lichess username is set
- **THEN** my cell shows "You" with my rating

#### Scenario: Off-book wording

- **WHEN** a listed game left the repertoire at 2…e6
- **THEN** its row does not show where it went off-book

#### Scenario: Wide screen

- **WHEN** the My games page is shown in a window 1920 px wide
- **THEN** the games table spans the width beside the app sidebar, minus the page padding

#### Scenario: More rows

- **WHEN** 42 games match
- **THEN** 20 rows and "Showing 20 of 42" are shown, and "Show more" shows 40

#### Scenario: No games

- **WHEN** an account is connected and no game is synced
- **THEN** "No games synced yet" is shown with a "Sync now" button

#### Scenario: Click a row

- **WHEN** I click the opponent's name in the row of the game `lichess:abc` on `/games?filter=gap`
- **THEN** `/games/lichess%3Aabc` opens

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

The system SHALL show at `/games/:gameId` the board oriented to my side with a player bar above and below it, and a
side panel whose header shows the opening name (else "vs <opponent>") and one line "<result> · <how it ended> · <time
control> · <date> · <my colour>" (unknown parts left out) followed inline by a link "Open on Lichess" or "Open on
Chess.com" (reading "Lichess ↗" / "Chess.com ↗"). The panel has no link back to My games. When the game left its
repertoire, the Review tab shows the off-book wording in a box with its action.

#### Scenario: Header

- **WHEN** the game page of a Chess.com game I won as White by resignation, `TimeControl "600"`, on Dec 13 of this
  year, in the Rapport-Jobava System, opens
- **THEN** the header shows "Rapport-Jobava System" and, on one line, "Won · resignation · 10 min · Dec 13 · White"
  then the "Chess.com ↗" link to the game

#### Scenario: Back keeps the filter

- **WHEN** the user opened the game from `/games?filter=gap` and switched to the Moves tab
- **THEN** the side panel shows no "My games" link, and going back in the browser opens `/games?filter=gap`

#### Scenario: Time control with increment

- **WHEN** the game's clock control is 180 seconds plus 2
- **THEN** the header shows "3+2"

#### Scenario: Mistake

- **WHEN** the game page of a mistake at `2…e6` (repertoire `g6`) opens
- **THEN** the board shows the position before `2…e6` with a red arrow for e6 and a green one for g6, the box reads
  "You played 2…e6, repertoire says g6" and "Practice line" opens
  `/openings/<repertoire>/practice?all=true&line=<moves before 2…e6>`

#### Scenario: Gap

- **WHEN** the game page of a gap at the opponent's `2…Bf5` opens
- **THEN** the board shows the position after `2…Bf5`, the box reads "Opponent played 2…Bf5, no answer saved" and
  "Build" opens the builder of that repertoire at the line including `2…Bf5`

#### Scenario: Left book

- **WHEN** the game page of a game that left the book at `3.Nf3` opens
- **THEN** the box reads "Left book at 3.Nf3"

#### Scenario: In book

- **WHEN** the game stayed in book, or no repertoire reviewed it
- **THEN** the board shows the final position and no off-book box is shown

#### Scenario: Unknown game

- **WHEN** no listed game has that id
- **THEN** "Game not found" is shown with a "Back to My games" action

### Requirement: Analysis in the games table

The games table SHALL show for each analysed game my accuracy and a dot with my blunder + mistake count (red with a
blunder, orange otherwise, none when 0), "Analysing…" while queued or analysing, and nothing for games without
analysis; it SHALL refresh while any listed game is queued or analysing.

#### Scenario: Analysed row

- **WHEN** a game is analysed with accuracy 91 and 1 blunder, 2 mistakes
- **THEN** the row shows "91%" and a red dot with "3"

#### Scenario: Pending row

- **WHEN** the game is queued
- **THEN** the row shows "Analysing…" and updates once it is done

### Requirement: Game page analysis header

The game page SHALL request the game's analysis when it has none. Once done, the Review tab shows no count of my
blunders, mistakes, inaccuracies or best moves (the key moments carry them), and the Moves tab one line "Accuracy
<mine>% you <opponent's>% <opponent>"; while pending the Review tab shows "Analysing this game…", and after a failure
"The analysis of this game failed; it is retried later.".

#### Scenario: Counts and accuracy

- **WHEN** an analysed game where I made 2 blunders, 1 mistake, 5 inaccuracies and 22 best moves with 90.8% accuracy
  against A_R_S_H_O's 89.0% is opened
- **THEN** Review shows no "2 blunders", "1 mistake", "5 inaccuracies" or "22 best" chips, and Moves shows "Accuracy
  90.8% you 89.0% A_R_S_H_O"

#### Scenario: Old game opened

- **WHEN** a game outside the backlog window is opened
- **THEN** its analysis is requested and "Analysing this game…" is shown until it is done

### Requirement: Annotated move list and graph

The game page SHALL mark the flagged moves of both sides in the move list (`??` blunder, `?` mistake, `?!` inaccuracy,
coloured) and show under the panel header, whatever the tab, a White-win-% graph over the plies with dots on my
flagged moves and a mark on the ply shown; clicking the graph or a dot shows that ply.

#### Scenario: Click a blunder dot

- **WHEN** I click the dot of 10…O-O
- **THEN** the board shows the position after 10…O-O

#### Scenario: Graph on every tab

- **WHEN** I switch to the Coach tab of an analysed game
- **THEN** the graph is still shown

#### Scenario: Opponent's blunder

- **WHEN** the analysis classifies the opponent's 7…Qxb2 as a blunder
- **THEN** the move list shows `Qxb2??` and the key moments do not list it

### Requirement: Coach summary on the game page

The Review tab SHALL show the coach summary under "Coach summary", rendered from Markdown (bold, bullet lists,
paragraphs only; no HTML), collapsed to its first paragraph (at most 4 lines) with "Read full summary" when there is
more and "Show less" once expanded; "Writing the summary…" while pending; after a failure the error with a "Try again"
action; and when the coach is unavailable a note saying why (off in settings, Claude CLI missing, or not signed in).
There is no action to write a finished summary again. While a key moment is open the summary shows as one line.

#### Scenario: Summary ready

- **WHEN** the summary is stored
- **THEN** it is shown with its bold moves and bullets

#### Scenario: Long summary starts collapsed

- **WHEN** the summary has three paragraphs
- **THEN** only the first is shown with "Read full summary"; clicking it shows all three and "Show less"

#### Scenario: Short summary

- **WHEN** the summary is one short paragraph
- **THEN** it is shown whole with no "Read full summary"

#### Scenario: No regenerate

- **WHEN** the summary is done
- **THEN** no "Regenerate" action is offered

#### Scenario: Failed summary

- **WHEN** writing the summary failed
- **THEN** the error and "Try again" are shown, and "Try again" asks the coach to write it again

#### Scenario: CLI missing

- **WHEN** the coach status is `missing`
- **THEN** the Review tab says "Install and sign in to the Claude CLI to get AI coaching" and still shows the key
  moments

#### Scenario: Summary while a key moment is open

- **WHEN** I open the key moment of 43.h5
- **THEN** the off-book box is hidden and the summary is one "Coach summary" line with the start of its text; clicking
  that line shows the summary collapsed as before

### Requirement: Ask your coach

The Coach tab SHALL show the stored conversation, each question prefixed with the position it was asked at, suggested
questions, a question field and a send button; a question is asked about the game ply shown on the board, or, while a
variation position is shown, about the game ply the variation starts from; the field shows the move asked about ("at 43. h5", "at the start"); the answer is shown as Markdown, "Thinking…" while waiting and an error message when the
coach fails. With the coach unavailable the tab shows why instead.

#### Scenario: Ask about the selected mistake

- **WHEN** the board shows 10…O-O and I ask "why is this a mistake?"
- **THEN** the question is sent with that ply and the answer appears under it

#### Scenario: Ask from a variation

- **WHEN** the board shows a variation that starts after 10…O-O
- **THEN** the field reads "at 10… O-O" and a question is sent with the ply after 10…O-O

#### Scenario: Suggested questions

- **WHEN** the board shows my blunder 43.h5 and I click "Why is this bad?"
- **THEN** "Why is this bad?" is sent with that ply; "What was the plan?" and "Explain all my mistakes" are offered
  too

#### Scenario: Move not flagged

- **WHEN** the board shows a move of mine that is not flagged, or the opponent's move
- **THEN** "Why is this bad?" is not offered

#### Scenario: Coach unavailable

- **WHEN** the coach status is `off`
- **THEN** the Coach tab says the coach is off in settings and offers no question field

### Requirement: Moves on the game board

The game page board SHALL accept legal moves for the side to move, either side, from any position shown: the game's
next move shows the game's next position; the existing variation's first move, played from the position the
variation starts from, enters that variation, showing its first move and keeping the rest of it; any other move starts
a variation from that position, replacing the previous variation, so only one variation off the game exists.

#### Scenario: Play the game move

- **WHEN** the board shows the position after 1.e4 of the game `1.e4 e5 2.Nf3` and I play e5
- **THEN** the board shows the game after 1…e5 and no variation is started

#### Scenario: Start a variation

- **WHEN** the board shows the position after 1.e4 and I play c5
- **THEN** the board shows the position after 1…c5 and the move list shows the variation `1…c5`

#### Scenario: Enter the existing variation

- **WHEN** a variation `1…c5 2.Nf3 d6` exists, I went back to the game after 1.e4 and I play c5
- **THEN** the board shows the variation after 1…c5 and the variation is still `1…c5 2.Nf3 d6`

#### Scenario: Replace the variation

- **WHEN** a variation `1…c5` exists and, on the game after 2.Nf3, I play 2…d6
- **THEN** the variation is `2…d6` and `1…c5` is gone

### Requirement: Playing on in the variation

The game page SHALL, while a variation position is shown, play a move on in the variation: the variation's next move
shows its next position; any other move replaces the rest of the variation from there.

#### Scenario: Keep playing a line

- **WHEN** the board shows the end of the variation `1…c5` and I play 2.Nf3, then 2…d6
- **THEN** the variation is `1…c5 2.Nf3 d6` and the board shows its last position

#### Scenario: Change a move inside the variation

- **WHEN** the variation is `1…c5 2.Nf3 d6`, the board shows it after 1…c5 and I play 2.c3
- **THEN** the variation is `1…c5 2.c3`

### Requirement: Variation in the move list

The Moves tab SHALL show the variation in the move list right after the game move it replaces, numbered, each move
clickable to show its position with the shown one highlighted, and while a variation position is shown a "Back to
game" action that shows the game position the variation starts from; the variation stays listed.

#### Scenario: Click a variation move

- **WHEN** the variation is `1…c5 2.Nf3 d6` and I click Nf3
- **THEN** the board shows the position after 2.Nf3 of the variation and Nf3 is highlighted

#### Scenario: Back to the game

- **WHEN** the board shows the variation `1…c5 2.Nf3` and I click "Back to game"
- **THEN** the board shows the game after 1.e4, no game move is replaced, and `1…c5 2.Nf3` is still listed

### Requirement: Game page navigation

The game page SHALL step through what is shown with ←/→/Home/End and with the nav bar's "First move", "Previous
move", "Next move" and "Last move" buttons: in the game they step through the game; in a variation through the game
up to the variation's start, then the variation, Home showing the game's start and End the variation's end. "Play"
steps forward one move per second until the end and becomes "Pause"; "Flip board" turns the board.

#### Scenario: Step back out of the variation

- **WHEN** the board shows the first move of a variation starting after 1.e4 and I press ←
- **THEN** the board shows the game after 1.e4

#### Scenario: Step forward in the game

- **WHEN** the board shows the game after 1.e4 and I press →
- **THEN** the board shows the game after 1…e5, even if a variation starts after 1.e4

#### Scenario: Ends

- **WHEN** the board shows a variation and I press End, then Home
- **THEN** the board shows the variation's last position, then the game's start position

#### Scenario: Buttons at the ends

- **WHEN** the board shows the game's start position
- **THEN** "First move" and "Previous move" are disabled

#### Scenario: Play the game

- **WHEN** the board shows the game after 1.e4 and I click "Play"
- **THEN** one second later it shows 1…e5, a second after that 2.Nf3, and the button reads "Pause"

#### Scenario: Play stops

- **WHEN** the game is playing and I click "Pause", press a navigation key, click a move or play one, or the last
  move is reached
- **THEN** stepping stops and the button reads "Play"; at the last move "Play" is disabled

#### Scenario: Flip the board

- **WHEN** I play White and click "Flip board"
- **THEN** the board is seen from Black and my bar moves above it; clicking again turns it back; a reload shows it
  from my side

### Requirement: Engine on the game page

The game page SHALL, while the Moves tab's "Engine" switch is on (default on, remembered in the browser), analyse the
position shown with the in-browser engine and show an evaluation bar beside the board, and in the Moves tab the
engine name and depth ("Stockfish 19 Lite · depth 18") and its 3 best lines; off, none of them is shown and the
engine does not run, except while a variation position is shown (the "Your line" card).

#### Scenario: Position shown changes

- **WHEN** the engine is on and I step to another position, of the game or the variation
- **THEN** the eval bar, the depth and the lines are of the new position

#### Scenario: Engine off

- **WHEN** I switch the engine off and reload the page
- **THEN** the switch is still off and neither the eval bar nor the lines are shown on a game position

#### Scenario: Engine off in a variation

- **WHEN** the engine is off and I play a move off the game
- **THEN** the eval bar and the "Your line" card's lines are shown for the variation position, and gone again after
  "Back to game"

#### Scenario: Engine unavailable

- **WHEN** the browser cannot run the engine
- **THEN** the Moves tab says "The engine can't run in this browser" and the rest of the page works

### Requirement: Engine lines

The game page SHALL show each engine line with its eval badge (`+0.34`, `-1.16`, `M3`) and up to 8 plies of numbered
SAN with piece icons for piece moves, from the position shown; clicking a line plays it from that position, showing
its first move, by the rules of moves on the game board.

#### Scenario: Line badge and moves

- **WHEN** the engine gives `-1.16` with `Qc7 Be2 h5` in the position after 13.Na4 (Black to move)
- **THEN** the line reads `-1.16` and `13…♛c7 14.♗e2 h5`

#### Scenario: Click a line

- **WHEN** the board shows the game after 1.e4 (game continues 1…e5) and I click the line `c5 Nf3 d6`
- **THEN** the variation is `1…c5 2.Nf3 d6` and the board shows it after 1…c5

### Requirement: Classification icon on the board

The game page SHALL show the classification glyph (`?!`, `?`, `??`, coloured) on the destination square of the game
move shown when that move, of either side, is an inaccuracy, mistake or blunder; no icon is shown for other moves or in
a variation.

#### Scenario: Opponent's mistake shown

- **WHEN** the board shows the game after the opponent's 7…Qxb2, a mistake
- **THEN** `?` sits on b2

#### Scenario: Variation position

- **WHEN** the board shows a variation move
- **THEN** no classification icon is on the board

### Requirement: Game page panel order

The game page's side panel SHALL show, top to bottom: the header with its links, the eval graph, the tabs "Review",
"Moves" and "Coach", the selected tab's content (scrolling) and the nav bar.

#### Scenario: Mistakes before the chat

- **WHEN** an analysed game with an available coach is opened
- **THEN** the key moments are in the Review tab, which comes before the Coach tab holding the chat

#### Scenario: Default tab

- **WHEN** an analysed game is opened at `/games/<id>`
- **THEN** the Review tab is selected and its key moments are shown

#### Scenario: Tab in the URL

- **WHEN** I click "Moves", then reload
- **THEN** the URL has `tab=moves` and the Moves tab is still selected; `tab=coach` opens the Coach tab and an
  unknown `tab` the Review tab

### Requirement: Game moves in coach texts

The game page SHALL make each numbered move (`15.Nf3`, `15...Nxe4`, `15…Nxe4`, `15. Nf3`) in the coach summary, the
mistake explanations (coach text and engine facts) and the coach chat answers interactive when it is the game's move
at that number: hovering or focusing it shows the position after it, leaving goes back to what was shown, clicking
shows it and keeps it. While a move is hovered, the engine panel and eval bar stay on the position picked. A
move without a number stays plain text.

#### Scenario: Hover a game move

- **WHEN** the board shows the position before 10…O-O and I hover `15...Nxe4` in the summary, the game's 30th ply
- **THEN** the board shows the position after 15…Nxe4 and the move list marks it; leaving the move shows the position
  before 10…O-O again

#### Scenario: Engine while hovering

- **WHEN** the engine is on and I hover `15...Nxe4`
- **THEN** the engine lines and the eval bar stay those of the position picked before the hover

#### Scenario: Click a game move

- **WHEN** I click `15...Nxe4` and move the pointer away
- **THEN** the board stays on the position after 15…Nxe4

#### Scenario: Unnumbered move

- **WHEN** the text says "Nxe4 was strong"
- **THEN** `Nxe4` is plain text

#### Scenario: Moves following a numbered one

- **WHEN** the text says `15...Nxe4 16.Bd3 O-O` and all three are the game's moves
- **THEN** each of the three shows the position after it

#### Scenario: Move in a mistake explanation

- **WHEN** a selected mistake's facts say "Refutation: 11.Nxe5 Nxe5" and `11.Nxe5` is the game's move
- **THEN** hovering `11.Nxe5` shows the position after it

### Requirement: Variations in coach texts

The game page SHALL treat a numbered move that is legal at that point but not the game's move, together with the moves
that follow it in the same run of moves, as a variation: hovering or focusing any of its moves shows the position
before the first one with the whole variation played and an arrow for each of its moves; clicking keeps it shown until
another move or ply is picked, and makes it the move list's variation (replacing any other). A move that is not legal ends the variation; a numbered move that is not legal at its
number stays plain text.

#### Scenario: Suggested alternative

- **WHEN** the game had 15…Nxe4 and the text says `15...Nf6 16.Bd3 O-O`
- **THEN** hovering `Nf6`, `Bd3` or `O-O` shows the position after 15…Nf6 16.Bd3 O-O from the game's position before
  move 15…, with three arrows

#### Scenario: Illegal tail

- **WHEN** the text says `15...Nf6 16.Bxh8` and `Bxh8` is not legal after 15…Nf6
- **THEN** the variation is `15...Nf6` alone and `16.Bxh8` is plain text

#### Scenario: Illegal numbered move

- **WHEN** the text says `15...Qxh2` and no black queen can reach h2 at that point
- **THEN** `15...Qxh2` is plain text

#### Scenario: Click a variation

- **WHEN** I click `15...Nf6`, move the pointer away, then click ply 20 in the move list
- **THEN** the variation stays shown until the click on the move list, which shows the position after ply 20

### Requirement: Player bars

The game page SHALL show a bar for each player, the opponent's above the board and mine below it (swapped when the
board is flipped), with the name, the rating in brackets when known, the pieces that player captured by the position
shown (pawns, knights, bishops, rooks, queens) and, on the side ahead in material, the lead ("+3", pawn 1, knight and
bishop 3, rook 5, queen 9).

#### Scenario: Names and ratings

- **WHEN** I (sergigp, 1209) play A_R_S_H_O (1176)
- **THEN** the top bar reads "A_R_S_H_O (1176)" and the bottom bar "sergigp (1209)"

#### Scenario: Material after a capture

- **WHEN** the position shown is after `1.e4 d5 2.exd5`
- **THEN** my bar shows a captured black pawn and "+1", and the opponent's bar shows nothing

#### Scenario: Material in a variation

- **WHEN** I play a capture off the game
- **THEN** the bars show the material of the variation position

#### Scenario: Unknown rating

- **WHEN** the opponent's rating is unknown
- **THEN** the top bar shows only the name

### Requirement: Clocks on the player bars

Each player bar SHALL show that player's clock at the game ply shown: the time left after their latest move up to it,
or the base time before their first move; my bar also shows "<time> on this move" when the latest move shown is mine
and its time spent is known. In a variation the clocks are those of the game ply it starts from. A game without
clocks shows no clock.

#### Scenario: Clocks per move

- **WHEN** the board shows the position after 43.h5, my clock read 1:37 after it (2 s spent) and the opponent's 4:12
  after 42…a5
- **THEN** my bar shows "1:37" and "2s on this move", the opponent's "4:12"

#### Scenario: Stepping updates the clocks

- **WHEN** I step forward to 43…Kd2, played with 4:05 left
- **THEN** the opponent's bar shows "4:05", mine still "1:37" without the time on the move

#### Scenario: Before the first move

- **WHEN** the board shows the start of a 10-minute game
- **THEN** both bars show "10:00"

#### Scenario: Under ten seconds

- **WHEN** the clock left is 9.5 seconds
- **THEN** it reads "0:09.5"

#### Scenario: No clocks

- **WHEN** the game has no clock readings
- **THEN** the bars show no clock and no time on the move

### Requirement: Key moments

The Review tab SHALL list under "Key moments" my flagged moves grouped by severity: Blunders, then Mistakes, then
Inaccuracies, each group headed with its name and how many moves it holds, empty groups left out, and game order
inside a group. Each row shows its glyph (`?!`, `?`, `??`, coloured), the numbered move, "best <move>", the engine
evaluation before and after the move (pawns from White's point of view with one decimal, mates as "M3" / "−M2", or
the win-% drop when either evaluation is missing) and my clock after the move when known.

#### Scenario: Grouped by severity

- **WHEN** my flagged moves are 8.a3 (inaccuracy), 12.Nd5 (blunder), 20.Qe2 (mistake) and 31.h4 (blunder)
- **THEN** the key moments show a Blunders group of 2 with 12. Nd5 then 31. h4, a Mistakes group of 1 with 20. Qe2,
  and an Inaccuracies group of 1 with 8. a3, in that order

#### Scenario: Empty group left out

- **WHEN** my only flagged moves are two inaccuracies
- **THEN** only the Inaccuracies group is shown

#### Scenario: Row content

- **WHEN** my 43.h5 is a blunder from +4.1 to −3.8, the engine's best Kg1, played with 1:37 left
- **THEN** its row reads "??", "43. h5", "best Kg1", "+4.1 → −3.8" and "1:37"

#### Scenario: Blunder into a mate

- **WHEN** my move turns a position evaluated +1.2 into mate in 2 for Black
- **THEN** its row reads "+1.2 → −M2"

#### Scenario: Evaluation missing

- **WHEN** the analysis has no score for the position after my blunder (win 52.4% → 34.1%)
- **THEN** its row reads "−18.3"

#### Scenario: No flagged moves

- **WHEN** none of my moves is flagged
- **THEN** "No inaccuracies, mistakes or blunders. Well played!" is shown

### Requirement: Open key moment

Clicking a key moment SHALL show the position before the move with a red arrow for my move and a green one for the
best move and expand it inline (one open at a time; clicking it again closes it) with the coach's explanation (else
the engine facts: reason, best line, refutation, with "Explain" when the coach is available), "You played it in <spent>
with <clock> left." when known, "Try <best> on the board", "Show refutation" when there is one, and "Ask the coach"
when the coach is available.

#### Scenario: Open a blunder

- **WHEN** I click the key moment 43.h5 that has a coach explanation
- **THEN** the board shows the position before 43.h5 with both arrows, and the moment shows the explanation, "You
  played it in 2s with 1:37 left.", "Try Kg1 on the board" and "Ask the coach"

#### Scenario: Inaccuracy without coach text

- **WHEN** I open an inaccuracy the coach has not explained and the coach is available
- **THEN** its facts are shown with an "Explain" action that asks the coach for it

#### Scenario: Try the best move

- **WHEN** I click "Try Kg1 on the board"
- **THEN** the board shows the position after 43.Kg1 as a variation and no practice is recorded

#### Scenario: Show the refutation

- **WHEN** I click "Show refutation" for 10…O-O refuted by `11.Bxh7+ Kxh7`
- **THEN** the board steps to the position after `11…Kxh7` and the move list shows `11.Bxh7+ Kxh7` as the variation
  after 10…O-O

#### Scenario: Ask the coach about the moment

- **WHEN** I click "Ask the coach" on 43.h5
- **THEN** the Coach tab opens, the board shows the position after 43.h5 and the question field has the focus, reading
  "at 43. h5"

### Requirement: Your line card

While a variation position is shown the Review tab SHALL show a "Your line" card above the key moments: "<my first
move> instead of <the game's move>" (with its glyph), the grade of my move, my evaluation and the game move's, the
engine's 3 best lines of the position shown (clickable as engine lines) and "Back to game".

#### Scenario: Best move tried

- **WHEN** I play 43.Kg1 from the position before 43.h5 (best Kg1 at +4.1, h5 dropped to −3.8) and the engine gives
  +4.1 after Kg1
- **THEN** the card reads "43. Kg1 instead of 43. h5??", "Best move. Keeps +4.1; the game move dropped to −3.8." and
  lists 3 engine lines

#### Scenario: Worse move tried

- **WHEN** my move loses 12 of win chance against the best and the game move was not flagged (kept +0.5)
- **THEN** the grade reads "Mistake. Drops to <my eval>; the game move kept +0.5."

#### Scenario: Checking

- **WHEN** the engine has not reached depth 12 on the position after my move
- **THEN** the card reads "Checking your move…" instead of the grade

#### Scenario: Engine switched off

- **WHEN** the Moves tab's engine switch is off and I play a move off the game
- **THEN** the card says "Engine on for this line" with the engine name and depth, and shows its lines

#### Scenario: Engine unavailable

- **WHEN** the browser cannot run the engine and my move is not the engine's best
- **THEN** the card says "The engine can't run in this browser" and shows no grade

#### Scenario: Back to the game

- **WHEN** I click "Back to game"
- **THEN** the card is gone, the board shows the game position the variation starts from and the key moment that was
  open is open again

#### Scenario: After the game's last move

- **WHEN** I play a move from the game's final position
- **THEN** the card names my move without "instead of"

### Requirement: Practice attempt from a key moment

While a key moment is open and the board shows the position before it, the first move I play there that is not the
game's move SHALL count as a practice attempt for that position: graded by Train's move grading against the stored
best score, it is sent once as a Train answer (`POST /api/train/answers` with the position and the grade), and the card
then says "Counted as practice". One attempt per key moment per page visit.

#### Scenario: Attempt recorded

- **WHEN** I open 43.h5 and play Kg1, the engine's best
- **THEN** `POST /api/train/answers` is sent with the position before 43.h5 and grade `best`, and the card says
  "Counted as practice"

#### Scenario: Attempt graded by the engine

- **WHEN** I play a move the analysis has no score for
- **THEN** the answer is sent once the engine has reached depth 12 on the position after it, with that grade

#### Scenario: Only the first attempt counts

- **WHEN** I go back to the game and play another move from the same position
- **THEN** no second answer is sent

#### Scenario: Not an attempt

- **WHEN** I play a move with no key moment open, click "Try <best> on the board", an engine line, "Show refutation"
  or a move of a coach text, or replay the game's own move
- **THEN** no answer is sent

#### Scenario: Ungraded move

- **WHEN** the engine cannot run and my move is not the engine's best
- **THEN** no answer is sent

#### Scenario: Answer fails

- **WHEN** the answer is rejected
- **THEN** the card says "Couldn't save this practice" with the error

### Requirement: Move times in the move list

The Moves tab's move list SHALL show one move number per line, with White's move and Black's move of that number in
aligned columns, and for each game move whose time spent is known, the time spent ("4s", "1m 05s") and a bar whose
length is that time relative to the longest move of the game. A variation stays on a line of its own after the move
it replaces. Move lists elsewhere in the app keep their inline layout.

#### Scenario: One move number per line

- **WHEN** the Moves tab of a 30-move game is shown in a panel wide enough for several move numbers side by side
- **THEN** each move number starts a new line, and the White moves of every line start at the same horizontal position

#### Scenario: Time bars

- **WHEN** 41.Bf2 took 22 s, the longest move of the game, and 41…Ne2 took 7 s
- **THEN** Bf2 shows "22s" with a full bar and Ne2 "7s" with a bar a third as long

#### Scenario: No clocks

- **WHEN** the game has no clock readings
- **THEN** no time or bar is shown
