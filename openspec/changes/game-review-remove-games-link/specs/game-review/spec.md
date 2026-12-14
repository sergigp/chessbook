## MODIFIED Requirements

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
