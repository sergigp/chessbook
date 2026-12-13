# Spec Delta

## MODIFIED Requirements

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
win-% drop ("blunder −18.3"); selecting one shows the position before the move with a red arrow for my move and a
green one for the best move, its explanation (coach text, else the deterministic facts: reason, best line, refutation)
and "Show on board", which plays the refutation on the board as the variation after my move.

#### Scenario: Select a blunder
- **WHEN** I select "10… O-O blunder −18.3"
- **THEN** the board shows the position before 10…O-O with both arrows and the explanation of 10…O-O

#### Scenario: Inaccuracy without coach text
- **WHEN** I select an inaccuracy and the coach is available
- **THEN** its facts are shown with an "Explain" action that asks the coach for it

#### Scenario: Show the refutation
- **WHEN** I click "Show on board" for 10…O-O refuted by `11.Bxh7+ Kxh7`
- **THEN** the board steps to the position after `11…Kxh7` and the move list shows `11.Bxh7+ Kxh7` as the variation
  after 10…O-O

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

## ADDED Requirements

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
