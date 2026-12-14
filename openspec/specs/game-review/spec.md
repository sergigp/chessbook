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
Opponent, Result, Opening, Where it went off-book and Date, each row with a "Review" link to its game page; clicking
anywhere on a row opens its game page like the link; 20 rows show at first, "Show more" adds 20, and "Showing X of Y"
counts them.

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

#### Scenario: Click a row

- **WHEN** I click the opponent's name in the row of the game `lichess:abc` on `/games?filter=gap`
- **THEN** `/games/lichess%3Aabc` opens and its "My games" link goes back to `/games?filter=gap`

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
wording, a board oriented to my side with the game's move list (clicking a move shows its position), a link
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

The game page SHALL request the game's analysis when it has none and show, once done, my accuracy, the opponent's
accuracy and badges "N Blunders", "N Mistakes", "N Inaccuracies"; while pending it shows "Analysing this game…".

#### Scenario: Old game opened

- **WHEN** a game outside the backlog window is opened
- **THEN** its analysis is requested and "Analysing this game…" is shown until it is done

### Requirement: Annotated move list and graph

The game page SHALL mark the flagged moves of both sides in the move list (`??` blunder, `?` mistake, `?!` inaccuracy,
coloured) and show under the board a White-win-% graph over the plies with dots on my flagged moves; clicking the
graph or a dot shows that ply.

#### Scenario: Click a blunder dot

- **WHEN** I click the dot of 10…O-O
- **THEN** the board shows the position after 10…O-O

#### Scenario: Opponent's blunder

- **WHEN** the analysis classifies the opponent's 7…Qxb2 as a blunder
- **THEN** the move list shows `Qxb2??` and the Mistakes list does not list it

### Requirement: Mistakes list

The game page SHALL list my flagged moves in game order with the piece moved, the move, the classification and the
engine evaluation before and after the move, in pawns from White's point of view with one decimal and mates as "M3" /
"−M2" ("blunder +0.8 → −2.3"); when the analysis lacks the evaluation of either position the label shows the win-%
drop instead ("blunder −18.3"). Selecting one shows the position before the move with a red arrow for my move and a
green one for the best move, its explanation (coach text, else the deterministic facts: reason, best line, refutation)
and "Show on board", which plays the refutation on the board as the variation after my move.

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

#### Scenario: Show the refutation

- **WHEN** I click "Show on board" for 10…O-O refuted by `11.Bxh7+ Kxh7`
- **THEN** the board steps to the position after `11…Kxh7` and the move list shows `11.Bxh7+ Kxh7` as the variation
  after 10…O-O

### Requirement: Coach summary on the game page

The game page SHALL show the coach summary rendered from Markdown (bold, bullet lists, paragraphs only; no HTML) under
"AI coach", collapsed to its first paragraph (at most 4 lines) with "Show more" when there is more, and "Show less"
once expanded; "Writing the summary…" while pending; after a failure the error with a "Try again" action; and when
the coach is unavailable a note saying why (off in settings, Claude CLI missing, or not signed in). There is no
action to write a finished summary again.

#### Scenario: Summary ready

- **WHEN** the summary is stored
- **THEN** it is shown with its bold moves and bullets

#### Scenario: Long summary starts collapsed

- **WHEN** the summary has three paragraphs
- **THEN** only the first is shown with "Show more"; clicking it shows all three and "Show less"

#### Scenario: Short summary

- **WHEN** the summary is one short paragraph
- **THEN** it is shown whole with no "Show more"

#### Scenario: No regenerate

- **WHEN** the summary is done
- **THEN** no "Regenerate" action is offered

#### Scenario: Failed summary

- **WHEN** writing the summary failed
- **THEN** the error and "Try again" are shown, and "Try again" asks the coach to write it again

#### Scenario: CLI missing

- **WHEN** the coach status is `missing`
- **THEN** the page says "Install and sign in to the Claude CLI to get AI coaching" and still shows the mistakes

### Requirement: Ask your coach

The game page SHALL offer "Ask your coach" with the stored conversation, a question field and a send button; a
question is asked about the game ply shown on the board, or, while a variation position is shown, about the game ply
the variation starts from, the field's placeholder saying so; the answer is shown as Markdown, "Thinking…" while
waiting and an error message when the coach fails.

#### Scenario: Ask about the selected mistake

- **WHEN** the board shows 10…O-O and I ask "why is this a mistake?"
- **THEN** the question is sent with that ply and the answer appears under it

#### Scenario: Ask from a variation

- **WHEN** the board shows a variation that starts after 10…O-O
- **THEN** the placeholder reads "Ask about the game after 10…O-O (not the variation)" and a question is sent with
  the ply after 10…O-O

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

The game page SHALL show the variation in the move list right after the game move it replaces, numbered, each move
clickable to show its position with the shown one highlighted, and while a variation position is shown a "Back to
game" action that shows the game position the variation starts from; the variation stays listed.

#### Scenario: Click a variation move

- **WHEN** the variation is `1…c5 2.Nf3 d6` and I click Nf3
- **THEN** the board shows the position after 2.Nf3 of the variation and Nf3 is highlighted

#### Scenario: Back to the game

- **WHEN** the board shows the variation `1…c5 2.Nf3` and I click "Back to game"
- **THEN** the board shows the game after 1.e4, no game move is replaced, and `1…c5 2.Nf3` is still listed

### Requirement: Game page navigation

The game page SHALL step through what is shown with ←/→/Home/End and with "First move", "Previous move", "Next move"
and "Last move" buttons: in the game they step through the game; in a variation through the game up to the
variation's start, then the variation, Home showing the game's start and End the variation's end.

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

### Requirement: Engine on the game page

The game page SHALL, while its "Engine" toggle is on (default on, remembered in the browser), analyse the position
shown with the in-browser engine and show an evaluation bar beside the board with the numeric eval, the depth reached
and the engine name ("depth=18 | Stockfish 19 Lite"), and its 5 best lines; off, none of them is shown and the engine
does not run.

#### Scenario: Position shown changes

- **WHEN** the engine is on and I step to another position, of the game or the variation
- **THEN** the eval bar, the depth and the lines are of the new position

#### Scenario: Engine off

- **WHEN** I switch the engine off and reload the page
- **THEN** the toggle is still off and neither the eval bar nor the lines are shown

#### Scenario: Engine unavailable

- **WHEN** the browser cannot run the engine
- **THEN** the panel says "The engine can't run in this browser" and the rest of the page works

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

### Requirement: Verdict on the game move

The game page SHALL, when a game move is shown and the analysis is done, show from the stored analysis "<move> is
best/good/an inaccuracy/a mistake/a blunder" with the eval after it and its classification icon, and, unless the move
was the engine's best, "<best> is best" with the eval of the position before the move and the best line; nothing is
shown for a variation position or the start position.

#### Scenario: Inaccuracy

- **WHEN** the board shows the game after 13.Na4, an inaccuracy leaving −1.16 where 13.h3 kept −0.67
- **THEN** the panel shows "Na4 is an inaccuracy" with `-1.16` and "h3 is best" with `-0.67` and its line

#### Scenario: Best move played

- **WHEN** the board shows a game move that was the engine's best
- **THEN** only "<move> is best" with its eval is shown

#### Scenario: Engine off

- **WHEN** the engine toggle is off and a flagged game move is shown
- **THEN** its verdict is still shown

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

The game page's side panel SHALL show, top to bottom: the game details and links, "AI coach", "Mistakes", then "Ask
your coach".

#### Scenario: Mistakes before the chat

- **WHEN** an analysed game with an available coach is opened
- **THEN** the "Mistakes" section comes before "Ask your coach"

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
