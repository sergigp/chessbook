# Design

## Review

- A side's game accuracy becomes Lichess's (mean of the volatility-weighted mean and the harmonic mean of its move accuracies), not the plain mean: a White blunder after 20 clean moves now gives White ~45, not ~91.
- Computed from White's win % at every analysed position (start and final included), not from the per-move accuracies alone, because the weights need the win % windows.
- Existing analyses: `ANALYSIS_VERSION` goes from 1 to 2 (decided, Q1): last-60-days games are re-analysed by the engine, older ones when requested; no recompute path from stored win %.
- Changed public types: `gameAccuracy` and `SideAccuracies` added, `sideAccuracy` removed; `moveAccuracy` unchanged.
- Storage and API: none (same `accuracy: { white, black }` field, new values).
- Out of scope: engine depth, classification thresholds, chess.com CAPS2 parity, the coach's praise thresholds.
- Assumed: no Lichess "+1 uncertainty bonus" per move (brief: per-move formula stays); move accuracies are our rounded (0.1) ones.
- Assumed: mates keep our win % (100/0) instead of Lichess's mate-as-centipawns; a side without moves stays 100; final value rounded to 0.1.
- Assumed: missing evaluations need no fix: every position is searched or the whole analysis fails, so `moveVerdict`'s `?? 50` is unreachable.
- Risks: accuracies drop noticeably (intended), so the coach praises ≥ 90 less often; old games outside the backlog show no analysis until re-requested.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the prose below.

## Types & Signatures

```ts
// apps/server/src/domain/analysis/accuracy.ts
export interface SideAccuracies {
  readonly white: number;
  readonly black: number;
}

/** unchanged */
export function moveAccuracy(winBefore: number, winAfter: number): number;

/**
 * Lichess game accuracy of each side, rounded to 0.1, 100 for a side without moves.
 * `whiteWins`: White's win % (0–100) at every position, start included (moves + 1 values, or none).
 */
export function gameAccuracy(whiteWins: readonly number[], firstMover: Side): SideAccuracies;

// removed: sideAccuracy
```

```ts
// apps/server/src/domain/analysis/analysis-version.ts
export const ANALYSIS_VERSION = 2;
```

## Call Stack

Analysing a game (background worker or `POST /api/games/:gameId/analysis` → `GameAnalyser.analyse`):

1. `analyseGame(deps, game, settings)` sweeps every position → `sweeps` (side-to-move win %).
2. `gameAccuracy(sweeps.map(whiteWinOf), plies[0]?.side ?? 'white')` replaces the two `accuracyOf` calls; `whiteWinOf` converts a sweep's win % to White's view with `sideToMove(sweep.epd)`, unrounded (the logic `positionScore` already has).
3. Inside `gameAccuracy`: window size = clamp(⌊moves / 10⌋, 2, 8); windows = (size − 2) copies of the first window, then every sliding window → one weight per move = clamp(population std-dev, 0.5, 12); move i is the first mover's when i is even, its accuracy `moveAccuracy` of the mover's win % before and after; per side `(Σ acc·w / Σ w + n / Σ 1/max(1, acc)) / 2`, rounded with `round1`.
4. The result is stored under `ANALYSIS_VERSION` 2; the queue already redoes analyses of another version.

## Test Plan

Group 1 enters through the game analyser with the fake engine, the repository's established entry for analysis
behaviour (`game-analyser.test.ts`); the queue's version handling is already covered and unchanged.

1. Through the entry point
   - Behaviour: each side's game accuracy weighs its mistakes (`apps/server/src/domain/services/game-analyser.test.ts`)
     - `should rate both sides and count their errors` (existing): accuracies are the new formula's values for the scripted game, counts unchanged.
     - `should rate a side with several mistakes well below the mean of its moves`: a scripted game where Black makes 3+ mistakes among many best moves; whole `accuracy` object equals `gameAccuracy` of the stored positions' White win %, and Black's is at least 10 below the mean of Black's move accuracies.
     - `should rate a clean game 100 for both sides`: every move keeps the win %; `accuracy` is `{ white: 100, black: 100 }`.
     - `should analyse a game without moves` (existing): still `{ white: 100, black: 100 }`.
     - `should store the finished analysis` (existing): stored with the current `ANALYSIS_VERSION` and the new accuracy.
     - The other existing tests that assert `accuracy` (`should classify my blunder…`, `should count the opponent's errors…`, `should judge each side's moves…`) get their new expected values; their classifications and move accuracies are unchanged.

3. Below the entry point (`apps/server/src/domain/analysis/accuracy.test.ts`, supports the behaviour above; inputs are Lichess's `AccuracyPercentTest` centipawn lists, initial +15 first, turned into White win % with `winPercent`)
   - `should rate two good moves 100 for both sides`: both within 1 of 100.
   - `should rate a blunder on the first move close to 10`: White's, Black's and both sides' first-move blunders, each within 5 of 10, the other side within 1 of 100.
   - `should rate 20 perfect moves and a White blunder close to 50`: White within 5 of 50, Black within 1 of 100; and the mirror case (21 perfect moves and a Black blunder).
   - `should rate steady 65, 150 and 500 centipawn losses close to 76, 54 and 20`: each side within 8 of Lichess's value.
   - `should rate the moves of the side that moved first when Black starts`: Black-first cases (White blunders after Black's good move) give the blunder to White.
   - `should rate a side without moves 100`: empty input gives `{ white: 100, black: 100 }`.
   - `should keep game accuracy within 0 and 100` (fast-check property over random win % sequences, replacing the mean test).
   - `should be 100 for a move that keeps the win %`, `should fall with the drop`, `should stay within 0 and 100` for `moveAccuracy` (existing, unchanged).

No group 4 test: the existing smoke test `should analyse synced games with the engine and show the analysis of one`
already crosses this flow and asserts only the accuracy's format.
