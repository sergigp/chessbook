# Tasks

## Walking skeleton

- [x] In `apps/server/src/domain/analysis/accuracy.ts` add `SideAccuracies` and `gameAccuracy(whiteWins, firstMover)` returning the plain mean per side for now (the old behaviour, 100 without moves), call it from `analyseGame` in `game-analyser.ts` with White's unrounded win % of every sweep and the first mover, remove `sideAccuracy`/`accuracyOf` and the mean test; bump `ANALYSIS_VERSION` to 2 and replace literal `version: 1` meant as "current" in tests with `ANALYSIS_VERSION`. Done when `pnpm check` is green.

## Behaviour

- [x] Each side's game accuracy weighs its mistakes (Lichess formula): `accuracy.test.ts` — `should rate two good moves 100 for both sides`, `should rate a blunder on the first move close to 10`, `should rate 20 perfect moves and a White blunder close to 50`, `should rate steady 65, 150 and 500 centipawn losses close to 76, 54 and 20`, `should rate the moves of the side that moved first when Black starts`, `should rate a side without moves 100`, `should keep game accuracy within 0 and 100`; `game-analyser.test.ts` — `should rate a side with several mistakes well below the mean of its moves`, `should rate a clean game 100 for both sides`, and the new expected accuracies in `should rate both sides and count their errors`, `should classify my blunder…`, `should count the opponent's errors…`, `should judge each side's moves…`, `should store the finished analysis`, `should analyse a game without moves`.

## Verification

- [x] Run `scripts/run-tests.sh --all`, `pnpm build`, `scripts/run-tests.sh --lint` and `scripts/run-tests.sh --e2e`; all green.
- [x] Against the isolated app (CLAUDE.md "Running the real app isolated", stubs, temp database): set the Lichess username to a `hero-…` copy, `POST /api/games/sync`, wait until `GET /api/games/:gameId/analysis` is `done`; assert both accuracies equal `gameAccuracy` of the returned `positions[].winWhite` within 0.3 (stored win % is rounded), and that `GET /api/games` items show the same values. Record the plain mean of the returned move accuracies next to them for the evidence table.
