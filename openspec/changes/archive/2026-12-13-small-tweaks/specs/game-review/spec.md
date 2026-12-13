## MODIFIED Requirements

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

## ADDED Requirements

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
