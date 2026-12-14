# Proposal

## Why

In game review the moves written in the coach and mistake texts are dead text and the coach summary pushes the
mistakes below the fold. In Train there is no way to understand why a move was right or wrong without an extra click,
the link out opens a game page useless for analysis, the screen is cramped under the My games header and unlike game
review, and nothing shows how the session is going.

## What Changes

- Game page: every numbered move in the coach summary, the mistake explanations (coach text and engine facts) and
  the coach chat answers is interactive. A game move previews its position on hover and jumps there on click; a move
  that is not the game's previews the variation it starts (with the moves that follow it) from the position before it.
- Game page: no "Regenerate" for the coach summary ("Try again" after a failure stays); the summary starts collapsed
  to a short preview with "Show more"/"Show less"; the Mistakes section comes before "Ask your coach".
- Games table: clicking anywhere on a row opens its game page.
- Train: a running session takes the whole screen (board + side panel, like the game page), outside the My games
  header; the overview stays in the Train tab.
- Train: once a position ends the board becomes the analysis board at once (eval bar, free moves, move list, 3 engine
  lines) with the best move arrow; "Analyse" and "Close analysis" go away. Under the engine lines, "Common replies"
  lists the Lichess explorer moves for my rating band at the shown position (move, games, W/D/L), hidden when there
  are none.
- Train: the link to the site becomes "Analyse on Chess.com" / "Analyse on Lichess", opening the site's analysis board
  at the training position (`https://www.chess.com/analysis?fen=…`, `https://lichess.org/analysis/standard/…`).
- Train: progress pips (one per position: pending, solved, failed, current highlighted) and a "<done> done · <solved>
  solved · <failed> failed" line during the session; the end summary adds accuracy %, results per kind, best run in
  the session and the streak.
- New endpoint `GET /api/positions/explorer?line=<uci,…>`: the Lichess explorer moves of my rating band at the reached
  position, cache first within the network budget, `pending` while still loading.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `game-review`: games table row click, coach summary (no regenerate, collapsed preview, section order), interactive
  moves in coach and mistake texts.
- `position-training`: full-screen session, analysis board shown once a position ends, common replies, analysis link
  to the site, session progress and summary.
- `position-explorer`: the common moves endpoint.

## Complexity

**Level:** medium · web-only UI changes across two screens plus one small read endpoint; the free-text move parser
is the only intricate logic.

## Evidence

- Screenshots (1366×768) of the game page: a coach-text move hovered (board previewing it), the collapsed summary
  with the Mistakes section visible, and a variation previewed with arrows.
- Screenshots of Train: a failed position with the eval bar, engine lines, common replies and pips; the end summary.
- The `href` of "Analyse on Chess.com" for a black-side position.
- The output of `scripts/run-tests.sh --all` and the smoke suite.

## Manual checks for the reviewer

- Train session and game page read as the same app (spacing, panel sections, typography): visual judgement, no tool
  can assert it.
- The chess.com analysis board opens at the FEN with the board flipped for Black: needs a real chess.com session in a
  browser; the plan only asserts the URL.
