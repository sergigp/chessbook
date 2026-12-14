# Proposal

## Why

The new game review page and the games list carry clutter and one layout bug: a redundant back link and count chips,
key moments in an order that hides the worst errors, a Moves tab whose rows run into each other, and a games table
that wastes wide screens and names only the opponent.

## What Changes

- Game page side panel: the "My games" back link is removed; the site link ("Lichess ↗" / "Chess.com ↗") moves inline
  onto the header's summary line.
- Review tab: the count chips under the evaluation graph ("2 blunders", "1 mistake", …, "N best") are removed; the
  pending and failed analysis notes stay.
- Review tab: key moments are grouped by severity, Blunders then Mistakes then Inaccuracies, each group headed with
  its count, game order inside a group.
- Moves tab: the move list shows one move number per line, with White's and Black's moves (and their times) in aligned
  columns, instead of wrapping several move numbers onto one line.
- My games table: columns White and Black (each player's name and rating) replace Opponent; the "Where it went
  off-book" column is removed.
- My games page: the fixed maximum width is dropped so the page uses the width of large screens.

## Capabilities

### New Capabilities

### Modified Capabilities

- `game-review`: My games screen columns and width, game page header, analysis header counts, key moments grouping,
  move list layout in the Moves tab.

## Complexity

**Level:** low · web-only, no API or storage change; one shared component (move list) gets an opt-in layout.

## Evidence

Screenshots at 1920 px wide of: the My games table (White/Black columns, full width), the game page header with the
inline site link and no "My games" link, the Review tab with grouped key moments, and the Moves tab with one move
number per line.
