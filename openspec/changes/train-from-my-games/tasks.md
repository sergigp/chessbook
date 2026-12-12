# Tasks

## Walking skeleton

- [x] Create every type and signature of design.md `## Types & Signatures` in the files it names, with trivial bodies (empty catalog, `[]` work, `0` counts and streak, `{ streak: 0, puzzles: [] }` sessions, `best` grades, `done: true` line drafts) and whole schemas; split `SrsSchedule` out of `SrsCard` without changing practice behaviour; add migration `0002_train` and the three tables to `database-schema.ts`; the SQLite repositories with working reads and writes; `application/http/train.ts` (`trainRouter`, routes answering the trivial values with their real statuses and the validators of `TrainLine`/`TrainAnswer`) mounted at `/train` in `app.ts` and wired in `app-composition.ts`; `api/train.ts`, `queries/train.ts` (`trainKeys`, `useTrainOverview`, `useStartTrainSession`, `useAnswerTrainPuzzle`, `useRecordTrainLine`), `routes.train()`/`paths.train`, an empty `TrainScreen` routed at `/train`, `useTrainAnalysis()` called (doing nothing) in `AppLayout`; test data builders `aTrainLine()`, `aTrainCard()` (server `infrastructure/testing/`) and `trainPuzzle()`, `trainOverview()` (web `test-support/factories.ts`), and an `answerSearches` helper on the fake worker that answers each `go` with given info lines and a `bestmove`. Done when `pnpm check` passes with no new test.

## Behaviour

- [x] Recent games and progress: overview counts the 100 most recent games of my usernames and which are analysed (`positionScores`, `pgnEvals`, `engineCandidates`, `buildTrainCatalog`, `TrainCatalogLoader`, `TrainOverviewReader`); Train screen shows progress, positions ready, streak and the Start button.
  - `should report nothing to train without a configured username`
  - `should count only the 100 most recent games of my usernames`
  - `should report a game as analysed once its positions are scored and its lines stored`
  - web: `should show the analysis progress and the positions ready`, `should show when every recent game is analysed`, `should point to my games when there are no games to train on`
  - group 3: `win-chance.test.ts` (all), `train-candidate.test.ts` (all), `train-copy.test.ts` `should describe analysis progress`, `should describe a finished analysis`
- [x] Analysis work: the newest unanalysed game's unscored positions, then its missing lines.
  - `should list the unscored positions of the newest unanalysed game`
  - `should skip positions scored by a pgn annotation or by the rules`
  - `should list the missing lines once every position is scored`
  - `should list no work once every recent game is analysed`
  - group 3: `pgn-evals.test.ts` (all)
- [x] Recording a line (`TrainLineRecorder`, `POST /api/train/lines`).
  - `should record a line`
  - `should replace the line of a position`
  - `should fail to record a line with an illegal move`
  - `should fail to record a line whose scores do not match its moves`
  - group 3: `train-line.test.ts` (all)
- [x] Background analysis in the browser (`useTrainAnalysis`, `extendLine`, `lineSearchEpd`, background priority and multi-PV in the Stockfish adapter, `parseInfoLine` multipv; sync invalidates the train overview).
  - `should analyse the unscored positions and store their evaluations`
  - `should compute and store a forcing line`
  - `should search an interrupted position again`
  - `should not analyse without the engine`
  - `should retry thirty seconds after a failed store`
  - group 3: `apps/web/src/lib/train-line.test.ts` (all), `uci-info.test.ts` `should parse a second principal variation`
- [x] Session selection (`planTrainSession`, `isTrainDue`, `TrainSessionStarter`, `POST /api/train/sessions`).
  - `should start a session mixing the kinds of due positions`
  - `should fill a short kind with other due positions`
  - `should start an empty session when nothing is due`
  - `should put a failed position ahead of new ones`
  - `should keep one position per board position`
- [x] Session content (`toTrainPuzzle`, known moves, opening repertoire moves).
  - `should describe a blunder with its game, solution and known moves`
  - `should describe an opening deviation with my repertoire moves`
  - `should skip an opening deviation whose repertoire move is gone`
- [x] Answering (`TrainAnswerer`, `answerTrainCard`, `trainStreak`, `POST /api/train/answers`).
  - `should schedule a solved position three days later`
  - `should schedule a failed position for the next day`
  - `should report the streak of consecutive solved answers`
  - `should fail to answer with an unknown grade`
- [x] Playing a position (`TrainPuzzleView`, `trainReducer`, `gradeTrainMove`, `puzzleStart`, the move check with `useStockfish` at depth 12).
  - `should start from the opponent's last move and ask for a good move`
  - `should grade the solution move best and send the answer`
  - `should grade a known alternative good`
  - `should check an unknown move with the engine`
  - `should take back an unknown move without the engine`
  - `should grade a wrong opening move as a mistake and show my repertoire move`
  - group 3: `train-grade.test.ts` (all), `train-reducer.test.ts` (all), `puzzle-start.test.ts` (all)
- [x] Forcing lines in play.
  - `should play the reply and ask the next move of a forcing line`
  - `should fail a forcing line at the first wrong move`
  - `should end a forcing line solved on an accepted alternative move`
- [x] Feedback and session flow (`TrainFeedback`, summary, streak, start failure).
  - `should show the best move and the game after a position`
  - `should update the streak after each answer`
  - `should summarise the session and train again`
  - `should show an error if the session fails to start`
  - group 3: `train-copy.test.ts` `should describe the game a move was played in`, `should label the repertoire move for opening positions`
- [x] Navigation: "Train" link in the top bar between Practice and Tree, breadcrumb "Home › Train".
  - `should open train from the top bar`
- [ ] Train scores kept apart from the repertoire's evaluations: `Evaluation.source` gains `train`; `replacesEvaluation` (`domain/explorer/evaluation-precedence.ts`); `EvaluationRecorder.record(epd, evaluation, source)` built on `EvaluationRepository` (rewire `app-composition.ts`); optional `source` (`browser` | `train`, default `browser`) on the `POST /api/positions/evaluation` request schema; the `Evaluator` treats a `train`-only position as unevaluated in `evaluate`, `prefetch` and stores over it with `replacesEvaluation`; web `BrowserEvaluation`/`recordEvaluation` pass `source`, `useTrainAnalysis` sends `source: 'train'`.
  - `should record a train evaluation of an unevaluated position`
  - `should keep a cloud evaluation over a train one`
  - `should replace a train evaluation with a browser one`
  - `should ask the cloud for a position with only a train evaluation`
  - `should fail to record an evaluation with an unknown source`
  - `should count a position scored by a train evaluation`
  - web: `should analyse the unscored positions and store their evaluations` asserts `source: "train"` in each body
  - group 3: `evaluation-precedence.test.ts` (all); `evaluator.test.ts` `should prefetch a position with only a train evaluation`, `should replace a train evaluation with a shallower cloud child`, `should answer nothing from the cache for a position with only a train evaluation`

## Adapters

- [x] SQLite evaluation repository `findMany`, chunked: `should find the evaluations of many positions at once`.
- [x] SQLite train repositories: `should read back a stored line with its scores`, `should read back a card without a last review`.
- [x] Lichess game source requests `evals=true`: update the request-shape test to `should request games with the pgn, without openings or clocks, with evals`.
- [x] Stockfish engine adapter: `should not interrupt a search with a background one`, `should interrupt a background search for a foreground one`, `should report every line of a multi-line search`.

## End to end

- [x] `smoke-tests/specs/train.spec.ts` `should train a position from my synced games`; give `dragMove` (`smoke-tests/helpers/board.ts`) an optional orientation so Black positions can be played; allow a timeout long enough for real Stockfish to analyse the 6 stub games; add the spec to the table in `smoke-tests/README.md`.

## Documentation

- [x] Add a "Train" bullet to `## Features` in `README.md`: positions from your last 100 games (blunders, missed chances, ordinary positions, opening deviations) analysed in the browser and drilled with spaced repetition.

## Verification

- [x] Run `pnpm build`, `scripts/run-tests.sh --lint`, `scripts/run-tests.sh --coverage --e2e` and `pnpm check`; all green.
- [x] Real app, run isolated as in CLAUDE.md "Running the real app isolated" (stubbed Lichess/Chess.com, temp database): through the API set the `hero-…` usernames, import `1.e4 e5 2.Nf3 Nc6 3.Bc4` into "White openings" and sync; with the Playwright MCP browser open `/train` and assert "Analysed n/6 games" rising to "All 6 recent games analysed" while `POST /api/positions/evaluation` and `POST /api/train/lines` requests are sent; screenshot the progress.
- [x] Same app: start training, assert "Position 1 of N" and "Find a good move" after the context move animates; play a correct move and a wrong move on two positions; assert "Best"/"Mistake" (or the grade shown), "Best move: …" or "Your repertoire: …", "In the game you played … vs …", the game link `href`, the streak changing and the `POST /api/train/answers` bodies; screenshot the feedback panel.
- [x] Same app: `curl` `GET /api/train/overview` (whole body), `POST /api/train/lines` with an illegal move (`400 {"error":"Illegal move"}`) and `POST /api/train/answers` with grade `brilliant` (`400`); open the builder while analysis is running and assert its evaluation bar still updates (background search yields).
- [ ] After the train-source change: run `pnpm build`, `scripts/run-tests.sh --lint`, `scripts/run-tests.sh --coverage --e2e` and `pnpm check`; all green.
- [ ] Real app, run isolated as in CLAUDE.md (stubbed Lichess/Chess.com, temp database), usernames `hero-…`, synced, with no repertoire import: with the Playwright MCP browser keep `/train` open until "All 6 recent games analysed", asserting every `POST /api/positions/evaluation` body has `source: "train"`; then `curl` `GET /api/positions/evaluation?line=e2e4,e7e5,g1f3,b8c6` (a position of the stub Lichess game the stub cloud knows): the first answer is not a `train` evaluation (`evaluation: null` with `pending`, or a `cloud` one), and within a few seconds it answers the stub's depth-65 `source: "cloud"` evaluation; open that line in the builder and assert its evaluation bar shows the cloud score.
