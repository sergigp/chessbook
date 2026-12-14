# Proposal

## Why

Our game accuracy is far above chess.com's and the gap grows with the mistakes (6–8 mistakes: 80.3 here vs 49.6 on
chess.com), because a side's accuracy is the plain mean of its move accuracies and ~30 near-perfect moves drown out the
blunders. Lichess's game-accuracy formula weighs volatile moments and punishes bad moves through a harmonic mean.

## What Changes

- A side's accuracy becomes Lichess's game accuracy: the mean of the volatility-weighted mean (weights from a sliding
  window of win %) and the harmonic mean of its move accuracies. The per-move formula is unchanged.
- The analysis version is bumped, so stored analyses are redone by the engine: games of the last 60 days in the
  background, older ones when requested (decided, Q1).
- Matching chess.com's closed CAPS2 exactly is not a goal. Engine depth and classification thresholds are unchanged.

## Capabilities

### New Capabilities

### Modified Capabilities
- `game-analysis`: requirement "Accuracy" — a side's accuracy uses Lichess's game-accuracy formula instead of the mean.

## Complexity

**Level:** low · one pure function replaced, one call site and a version constant; the formula is checked against Lichess's own test cases.

## Evidence

A terminal session running the accuracy tests, plus a short before/after table (plain mean vs new accuracy) for
Lichess's reference cases and for one analysed stub game read from `GET /api/games/:gameId/analysis`.
