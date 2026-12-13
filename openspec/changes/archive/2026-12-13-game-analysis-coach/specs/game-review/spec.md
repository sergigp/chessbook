# Spec Delta

## ADDED Requirements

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
The game page SHALL mark my flagged moves in the move list (`??` blunder, `?` mistake, `?!` inaccuracy, coloured)
and show under the board a White-win-% graph over the plies with dots on my flagged moves; clicking the graph or a dot
shows that ply.

#### Scenario: Click a blunder dot
- **WHEN** I click the dot of 10…O-O
- **THEN** the board shows the position after 10…O-O

### Requirement: Mistakes list
The game page SHALL list my flagged moves in game order with the piece moved, the move, the classification and the
win-% drop ("blunder −18.3"); selecting one shows the position before the move with a red arrow for my move and a
green one for the best move, its explanation (coach text, else the deterministic facts: reason, best line, refutation)
and "Show on board" to step through the refutation.

#### Scenario: Select a blunder
- **WHEN** I select "10… O-O blunder −18.3"
- **THEN** the board shows the position before 10…O-O with both arrows and the explanation of 10…O-O

#### Scenario: Inaccuracy without coach text
- **WHEN** I select an inaccuracy and the coach is available
- **THEN** its facts are shown with an "Explain" action that asks the coach for it

### Requirement: Coach summary on the game page
The game page SHALL show the coach summary rendered from Markdown (bold, bullet lists, paragraphs only; no HTML) under
"AI coach", with a regenerate action; "Writing the summary…" while pending, and when the coach is unavailable a note
saying why (off in settings, Claude CLI missing, or not signed in).

#### Scenario: Summary ready
- **WHEN** the summary is stored
- **THEN** it is shown with its bold moves and bullets

#### Scenario: CLI missing
- **WHEN** the coach status is `missing`
- **THEN** the page says "Install and sign in to the Claude CLI to get AI coaching" and still shows the mistakes

### Requirement: Ask your coach
The game page SHALL offer "Ask your coach" with the stored conversation, a question field and a send button; a
question is asked about the ply shown on the board; the answer is shown as Markdown, "Thinking…" while waiting and an
error message when the coach fails.

#### Scenario: Ask about the selected mistake
- **WHEN** the board shows 10…O-O and I ask "why is this a mistake?"
- **THEN** the question is sent with that ply and the answer appears under it
