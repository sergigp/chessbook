## MODIFIED Requirements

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

### Requirement: Game page

The system SHALL show at `/games/:gameId` the board oriented to my side with a player bar above and below it, and a
side panel whose header shows the opening name (else "vs <opponent>"), "<result> · <how it ended> · <time control> ·
<date> · <my colour>" (unknown parts left out), a link "Open on Lichess" or "Open on Chess.com" (reading "Lichess ↗" /
"Chess.com ↗") and a "My games" back link to the list with the filters it came from. When the game left its
repertoire, the Review tab shows the off-book wording in a box with its action.

#### Scenario: Header

- **WHEN** the game page of a Chess.com game I won as White by resignation, `TimeControl "600"`, on Dec 13 of this
  year, in the Rapport-Jobava System, opens
- **THEN** the header shows "Rapport-Jobava System" and "Won · resignation · 10 min · Dec 13 · White"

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
- **THEN** the board shows the position after `2…Bf5` and "Build" opens the builder of that repertoire at the line
  including `2…Bf5`

#### Scenario: In book

- **WHEN** the game stayed in book, or no repertoire reviewed it
- **THEN** the board shows the final position and no off-book box is shown

#### Scenario: Back keeps the filter

- **WHEN** the user opened the game from `/games?filter=gap`, switched to the Moves tab and clicks "My games"
- **THEN** `/games?filter=gap` opens

#### Scenario: Unknown game

- **WHEN** no listed game has that id
- **THEN** "Game not found" is shown with a "Back to My games" action

### Requirement: Game page analysis header

The game page SHALL request the game's analysis when it has none. Once done, the Review tab shows chips with my
counts "N blunders", "N mistakes", "N inaccuracies" and "N best" (singular for 1), and the Moves tab one line
"Accuracy <mine>% you <opponent's>% <opponent>"; while pending the Review tab shows "Analysing this game…", and after
a failure "The analysis of this game failed; it is retried later.".

#### Scenario: Counts and accuracy

- **WHEN** an analysed game where I made 2 blunders, 1 mistake, 5 inaccuracies and 22 best moves with 90.8% accuracy
  against A_R_S_H_O's 89.0% is opened
- **THEN** Review shows "2 blunders", "1 mistake", "5 inaccuracies" and "22 best", and Moves shows "Accuracy 90.8% you
  89.0% A_R_S_H_O"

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
variation position is shown, about the game ply the variation starts from; the field shows the move asked about ("at
43. h5", "at the start"); the answer is shown as Markdown, "Thinking…" while waiting and an error message when the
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

## ADDED Requirements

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

The Review tab SHALL list under "Key moments" my flagged moves in game order, each with its glyph (`?!`, `?`, `??`,
coloured), the numbered move, "best <move>", the engine evaluation before and after the move (pawns from White's point
of view with one decimal, mates as "M3" / "−M2", or the win-% drop when either evaluation is missing) and my clock
after the move when known.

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

The Moves tab's move list SHALL show, for each game move whose time spent is known, the time spent ("4s", "1m 05s")
and a bar whose length is that time relative to the longest move of the game.

#### Scenario: Time bars

- **WHEN** 41.Bf2 took 22 s, the longest move of the game, and 41…Ne2 took 7 s
- **THEN** Bf2 shows "22s" with a full bar and Ne2 "7s" with a bar a third as long

#### Scenario: No clocks

- **WHEN** the game has no clock readings
- **THEN** no time or bar is shown

## REMOVED Requirements

### Requirement: Mistakes list

**Reason**: Replaced by "Key moments" and "Open key moment" in the Review tab.
**Migration**: The same rows, label and explanation are in Key moments; "Show on board" is "Show refutation".

### Requirement: Verdict on the game move

**Reason**: The design drops the verdict panel; key moments, the annotated move list and the engine lines cover it.
**Migration**: None.
