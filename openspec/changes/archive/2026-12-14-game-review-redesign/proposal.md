# Proposal

## Why

The game page shows everything at once and lacks what a chess.com user reads first: clocks, ratings and material. A
chess.com-style review (player bars around the board, a tabbed panel) makes a game readable at a glance, and turning a
move tried at a mistake into Train practice makes reviewing count.

## What Changes

- `GET /api/games` items gain `myRating`, `clockControl`, `ending` (how the game ended) and `clocks` (clock left and
  time spent for every ply, both sides), all derived from the stored game and its PGN: no migration, no re-sync.
- Game page layout: a player bar above and below the board (name, rating, captured pieces + material lead, clock at
  the ply shown; mine also the time spent on my last move), eval bar left of the board.
- Right panel: header (opening, result, how it ended, time control, date, my colour, site link, "My games"), the eval
  graph, tabs Review / Moves / Coach (`?tab=` in the URL, Review by default), and a nav bar (first, previous,
  play/pause, next, last, flip) always visible.
- Review tab: error-count chips, coach summary (first paragraph, "Read full summary"), off-book box with Practice
  line / Build, Key moments (glyph, move, best move, eval before → after, my clock). A key moment expands inline:
  coach explanation (else the engine facts with "Explain"), time spent, "Try <best> on the board", "Show refutation",
  "Ask the coach".
- "Your line" card in Review while a position off the game is shown: my move vs the game move, a grade and evals, the
  engine's top 3 lines (the engine runs for it even when switched off) and "Back to game".
- Moves tab: one-line accuracy, engine switch with its 3 best lines, move list with per-move time bars and the
  variation.
- Coach tab: the chat about the position shown, suggested questions, an input naming the move asked about.
- A move played off the game from the position before the open key moment is a practice attempt: graded with Train's
  rules and sent as a Train answer for that position (`POST /api/train/answers`), once per key moment per visit.
- **BREAKING** (UI only): the verdict panel on the game move ("Na4 is an inaccuracy / h3 is best") is removed;
  5 engine lines become 3; "Mistakes" becomes "Key moments"; "Practice this line" / "Build from here" become
  "Practice line" / "Build"; the "AI coach", "Mistakes" and "Ask your coach" sections move into the tabs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-review`: game list item content, and every game page requirement (layout, header, analysis, key moments,
  coach summary and chat, engine, navigation, variations, panel order; verdict removed; practice attempt added).

## Complexity

**Level:** high · a full re-layout of the game page with ~20 spec requirements rewritten, most of the game screen's
component tests rewritten, a new practice-attempt flow over the engine, and an additive API change.

## Evidence

Screenshots of the game page of the smoke stub's Chess.com game (hero vs villain2) on each tab: Review with a key
moment expanded, Review with the "Your line" card after a move tried at a mistake, Moves with time bars and engine
lines, Coach with a question; plus the request log showing the `POST /api/train/answers` of the attempt.
