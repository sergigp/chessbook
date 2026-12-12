# Tasks

## Walking skeleton

- [x] Create every type and signature of design.md `## Types & Signatures` in the files it names, wired end to end:
      `lib/material-balance.ts` (`materialCount` returns zero counts, `materialAfterLine` returns `undefined`,
      `materialBalance` returns 0), `lib/mistake-reason.ts` (`mistakeReason` returns `undefined`, `mistakeReasonText`
      returns `''`), `lib/engine-line.ts` (`formatEngineLine` returns `''`), `lib/analysis-line.ts` (fixed `AnalysisLine`
      values), `mistakeScoresLabel` in `lib/train-copy.ts` (returns `''`); `moveScores: []` in `initialTrainState` and the
      optional `score` on the `moved`/`checked` events (reducer ignores it); `multiPv` on `StockfishOptions` (passed to
      `engine.analyse`, part of the search key); `hooks/use-mistake-explanation.ts` (returns `undefined`) and
      `hooks/use-analysis-board.ts` (fixed line, engine disabled); `TrainExplanation` and `TrainAnalysisPanel` rendering
      nothing, called from `TrainFeedback` and `TrainPuzzleView`. No "Analyse" button yet. Done when `pnpm check` is green;
      no new behaviour, no new tests.

## Behaviour

- [x] Scores and refutation of a failed move — `apps/web/src/screens/train-screen.test.tsx` ›
      `should show my move and the best move scores after a failed position`,
      `should show the engine refutation of a failed move`,
      `should say the move is being analysed until the refutation is found`,
      `should show the scores without a refutation if the engine cannot run`, `should not explain a solved position`,
      `should not explain a failed opening position`; update `should check an unknown move with the engine` to expect
      `['go depth 12', 'go depth 16']`. Supported by `apps/web/src/lib/engine-line.test.ts` › `should number a line from
White`, `should number a line from Black`, `should stop after the plies asked`, `should stop at an illegal move`;
      `apps/web/src/lib/train-copy.test.ts` › `should label my move and the best move scores`, `should label an unknown
score`; `apps/web/src/lib/train-reducer.test.ts` › `should keep the score of each graded move`.
- [x] Reason of a failed move — `apps/web/src/screens/train-screen.test.tsx` › `should say a failed move loses a
piece`, `should say a failed move allows mate`, `should say a failed move missed a mate`, `should say a failed move
missed winning material`, `should give no reason if the lines prove none`. Supported by
      `apps/web/src/lib/material-balance.test.ts` › `should count the pieces of each side`, `should measure material at
the end of a short line`, `should stop a long line after ten plies`, `should take one more ply to answer a capture on
the tenth`, `should skip a line with an illegal move`, `should weigh the material from either side`;
      `apps/web/src/lib/mistake-reason.test.ts` › `should say a move allows mate`, `should say a move missed a mate`,
      `should prefer allowing mate over a missed mate`, `should name the queen, a rook, a knight and a bishop lost`,
      `should name the exchange lost`, `should name one or two pawns lost`, `should name a bishop lost with a pawn`,
      `should say material if no piece fits`, `should say a move missed winning a rook`, `should prefer a loss over a
missed win`, `should ignore a missed win my move also gets`, `should give no reason if nothing is proven`,
      `should word every reason`.
- [x] Open and close the analysis board — `apps/web/src/screens/train-screen.test.tsx` › `should open the analysis
board after a solved position`, `should open the analysis board after a failed position at the position before my
move`, `should show the refutation on the analysis board`, `should go back to the feedback board when the analysis
is closed`, `should go to the next position from the analysis board`.
- [x] Moves on the analysis board — `apps/web/src/screens/train-screen.test.tsx` › `should play moves for both sides
on the analysis board`, `should step through the analysis moves with the arrow keys`, `should replace the rest of the
line when another move is played`, `should go back to the training position`. Supported by
      `apps/web/src/lib/analysis-line.test.ts` › `should play a move after the shown ply`, `should keep the line if the
next move is played`, `should replace the rest of the line with another move`, `should play several moves and show
the first`, `should go to a ply within the line`.
- [x] Engine on the analysis board — `apps/web/src/screens/train-screen.test.tsx` › `should show the evaluation and
three engine lines`, `should play an engine line when clicked`, `should wait for the explanation before analysing`,
      `should analyse without the engine`.

## End to end

- [ ] `smoke-tests/specs/train.spec.ts` › `should train a position from my synced games`: extend as design.md
      `## Test Plan` group 4 says (fail the first blunder or missed chance with its `playedUci` and assert the scores,
      refutation and "Show on board"; open, use and close the analysis board on the first solved puzzle); `pnpm smoke
train` passes.

## Documentation

- [ ] `smoke-tests/README.md`: the `train.spec.ts` row says the flow now also fails a position (explanation) and
      analyses one.

## Verification

- [ ] Run `pnpm build`, `scripts/run-tests.sh --lint` and `scripts/run-tests.sh --coverage --e2e`; all green.
- [ ] Run the real app isolated (CLAUDE.md "Running the real app isolated"); `PATCH /api/settings
{"onboarded":true,"lichessUsername":"hero-check","chesscomUsername":"hero-check"}`, sync games from `/games` in a
      headless browser, wait on `/train` for "All 6 recent games analysed", start training. Fail the first blunder or
      missed chance with its `playedUci` (from the `POST /api/train/sessions` response): screenshot shows the grade,
      "Your move …: … · Best …: …", a reason sentence or none, "Refutation: …" and "Show on board"; click it: screenshot
      shows the board after the played move, the eval bar, the move list starting with that move and three engine lines
      with scores; press → twice: the board advances one move each time. Stop the app and remove its temp dir.
