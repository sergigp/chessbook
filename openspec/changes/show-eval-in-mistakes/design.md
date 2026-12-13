## Context

`FlaggedMove` stores only win % (`winBefore`/`winAfter`). The same `GameAnalysisResult` also holds `positions`:
one `PositionScore` per position (before each move, then the final one), each with a White-POV `score` ({cp} or
{mate}). `positions` has been required since server analysis shipped (#50), so every stored analysis has it.

## Goals / Non-Goals

**Goals:** label shows eval before → after; old analyses stay readable.
**Non-Goals:** reworking the game page (factory task #12), changing the eval graph, coach prompts or win-% data.

## Decisions

- **Read the evals from `positions[ply]` and `positions[ply + 1]` instead of adding cp/mate to `FlaggedMove`.**
  They are exactly the evaluation of the position before the move (best play) and after it, already White's point of
  view. Alternative (add `scoreBefore`/`scoreAfter` to `FlaggedMove` on the server) duplicates stored data, touches
  the shared schema and the analyser, and leaves old analyses on the fallback; reading `positions` gives old analyses
  the evals too.
- **New `formatPawns` in `engine-score.ts`**: one decimal, always signed except 0.0, typographic minus "−", mates
  "M3"/"−M2". `formatScore` (two decimals, ASCII "-") and `formatEval` ("#3") are used elsewhere and keep their
  formats.
- **`flaggedLabel(flag, positions)`** falls back to the win-% drop when either score is missing.

## Risks / Trade-offs

- [The game page rework (#12) also touches the Mistakes list] → change stays in the label helper plus one prop.
