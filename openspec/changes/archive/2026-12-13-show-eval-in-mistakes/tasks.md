## 1. Eval label

- [x] 1.1 Add `formatPawns` to `apps/web/src/lib/engine-score.ts` (`+0.8`, `−2.3`, `0.0`, `M3`, `−M2`), covered in `engine-score.test.ts`
- [x] 1.2 `flaggedLabel(flag, positions)` in `analysis-labels.ts` shows "blunder +0.8 → −2.3", falls back to the win-% drop when a score is missing; covered in `analysis-labels.test.ts`
- [x] 1.3 Pass `result.positions` from `game-screen.tsx` through `MistakesList`; update `game-screen.test.tsx` expectations (factory evals) so the screen shows the eval label
- [x] 1.4 `pnpm check` green

## 2. Verification

- [x] 2.1 Check the label in the real app with the isolated recipe in CLAUDE.md (analysed game, Mistakes list)

## Workflow follow-up

- Sync specs and archive the change, commit, open a PR
