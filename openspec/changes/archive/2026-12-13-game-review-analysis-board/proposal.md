# Proposal

## Why

Reviewing a game is read-only: I can click moves and see the refutation of a flagged move, but I cannot try "what if
I had played X here?", which is how you learn from a game. The game page becomes an analysis board like Chess.com's.

## What Changes

- The game page board accepts moves for both sides from any ply: the game's next move follows the game, any other
  move starts (or replaces) the one variation off the game, which can be played on.
- The variation is shown inline in the move list, after the game move it replaces, clickable, with a "Back to game"
  action.
- ←/→/Home/End and First/Previous/Next/Last move buttons step through the game and the variation.
- Live in-browser Stockfish on the position shown, behind an "Engine" toggle (on by default, remembered in the
  browser): an eval bar beside the board, the depth and engine name, and 5 engine lines with an eval badge and
  numbered SAN with piece icons; clicking a line plays it.
- A verdict on the game move shown, from the stored analysis: "<move> is an inaccuracy/mistake/blunder" with its
  eval, and "<best> is best" with its eval and best line.
- The opponent's moves are classified too: the analysis endpoint derives their classification when it reads a stored
  analysis (no re-analysis). Both sides' `?!`, `?`, `??` show in the move list, and the icon of the move shown sits on
  its destination square.
- "Show on board" of a mistake now plays its refutation as the variation, so it can be stepped through.
- "Ask your coach" in a variation asks about the game position the variation starts from, and says so.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-analysis`: the analysis endpoint returns a classification for the opponent's moves too.
- `game-review`: the game page becomes an analysis board (moves, variation, navigation, engine, verdict, icons for
  both sides; coach and refutation adapted).

## Complexity

**Level:** medium · mostly frontend state (game + one variation, navigation) and a new engine panel; the server change
is one pure derivation on read.

## Evidence

Screenshots of the game page: a flagged move shown with its verdict, eval bar, 5 engine lines and the icon on its
square; a variation inline in the move list with "Back to game".

## Manual checks for the reviewer

- The look of the eval bar, engine lines with piece icons and the square icon next to the Chess.com screenshot: visual
  judgement, no tool asserts it.
