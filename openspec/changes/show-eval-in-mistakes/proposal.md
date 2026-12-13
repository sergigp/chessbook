## Why

Each flagged move in the game page's Mistakes list reads like "blunder −25.0". The number is the drop in my win chance
in percentage points, but it looks like an engine evaluation and is far too big to be one, which is confusing.
Chess.com shows the engine evaluation before and after the move instead.

## What Changes

- The Mistakes list label shows the classification and the engine evaluation before and after the move, in pawns from
  White's point of view with one decimal: "blunder +0.8 → −2.3"; mates as "M3" / "−M2".
- The evaluations come from the analysis's per-position scores, which every stored analysis already has; no schema or
  server change. If a position score is missing, the label falls back to the win-% drop ("blunder −18.3").
- Unchanged: the eval graph (clearly win %, its dots carry no number), the mistake explanation (alternatives are
  labelled with "%"), the coach prompts (win % labelled as such, internal to the coach).

## Capabilities

### New Capabilities

### Modified Capabilities

- `game-review`: the "Mistakes list" requirement shows the evaluation before → after instead of the win-% drop.

## Impact

- `apps/web/src/lib/analysis-labels.ts` (`flaggedLabel`), `apps/web/src/lib/engine-score.ts` (one-decimal pawn
  format), `apps/web/src/components/games/mistakes-list.tsx` and `game-screen.tsx` (pass the position scores).
- No API, schema, migration or server change.
