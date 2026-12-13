# Tasks

Four phases; each ends green (`pnpm check`, `pnpm smoke`) and is usable on its own. Server tests use
`testDatabase()`, `fake-uci-engine.mjs` and `fake-coach-model`; never the real engine or CLI.

## 1. Refactors: shared chess helpers, PGN clocks, engine pool

- [x] 1.1 Move `material-balance`, `mistake-reason` and the SAN line formatting of `lib/engine-line.ts` from
      `apps/web/src/lib` to `packages/domain/src/chess/` with their tests; web imports them; verify `pnpm check` green
      and Train specs unchanged.
- [x] 1.2 Parse `[%clk h:mm:ss(.s)]` per main-line ply and the `TimeControl` header in `domain/pgn/pgn-clocks.ts`
      (same shape as `pgn-evals.ts`);
      verify unit tests for Chess.com and Lichess clock formats and PGNs without clocks.
- [x] 1.3 Lichess export requests `clocks=true` (game-sync delta); update `lichess-game-source.test.ts` request-shape
      tests.
- [x] 1.4 `infrastructure/engine/uci-engine-pool.ts`: persistent processes, `analyse(fen, { depth, multiPv })` →
      lines with side-to-move score + PV, restart on crash/timeout, `EngineFailure` result; native vs WASM command
      resolution (`STOCKFISH_PATH` else Node + `stockfish` package, added to server deps); env `ANALYSIS_DEPTH`,
      `ENGINE_WORKERS`, `ENGINE_THREADS` in `server-config.ts`. Replace `fake-uci-engine.mjs` with
      `engine/__fixtures__/scripted-uci-engine.mjs` (multipv/pv, crash once, hang); verify pool tests (multi-PV parse, mate scores, respawn after crash, timeout).
- [x] 1.5 Re-point the evaluator's `localEngine` at the pool through a `LocalEngine` adapter and delete the
      spawn-per-evaluation code; verify existing evaluator/position tests pass.

## 2. Game analysis (server) — engine numbers, no AI

- [x] 2.1 Pure `domain/analysis/`: `win-percent`, `classification` (elo + speed thresholds, skill source incl.
      Lichess −200), `accuracy`, `think-time`, `analysis-version`; verify unit tests for every scenario in
      `specs/game-analysis` (Equal, Blitz at 1500, Rapid at 1176, Lichess game, Perfect move, 10+0 game) plus property
      tests (win % monotonic, accuracy in 0–100).
- [x] 2.2 `domain/analysis/mistake-facts.ts` + `piece-list.ts`: alternatives within 5, only-move ≥ 15, refutation,
      reason via the shared `mistakeReason`; verify unit tests with hand-built engine outputs (hanging bishop case).
- [x] 2.3 Migration `0004_game_analysis` + `sqlite-game-analysis-repository` (save, find, list summaries; the queue
      order lives in the worker); verify repository tests and `database.test.ts` migration test.
- [x] 2.4 `domain/services/game-analyser.ts`: sweep a game (terminal positions without engine, PV to 12 plies),
      classify my moves, accuracies, flagged facts, save; verify service tests over a fixture game with the fake engine (incl. checkmate final position, engine failure →
      `failed`).
- [x] 2.5 `background-worker.ts` (derived queue, requested first, 60-day backlog newest first, version bump re-queue,
      failed retry after 1 h, `kick`, `runUntilIdle`, `stop`); synchronizer kicks it after storing games and gets
      an in-flight guard; start/stop in `buildServer`/`Server.close()`; verify worker tests with virtual time.
- [x] 2.6 HTTP: `GET/POST /api/games/:gameId/analysis`, `GET /api/analysis/status`, `analysis` in `GET /api/games`
      items; shared types in `packages/domain/src/games/`; verify router tests for every endpoint scenario (404s,
      queued, done payload).
- [x] 2.7 Web: games table accuracy column + error dot + "Analysing…" with polling; game page header (accuracies,
      badges, "Analysing this game…" + request on open), annotated move list, `eval-graph.tsx`, mistakes list with
      arrows, deterministic facts and "Show on board"; verify screen tests with `inProcessApi()` for each
      game-review delta scenario (except coach ones) and one smoke spec (`smoke-tests/game-analysis.spec.ts`) with a
      low `ANALYSIS_DEPTH`.

## 3. Coach (claude -p): summaries and mistake explanations

- [x] 3.1 `claude-cli-coach-model.ts` (`CoachModel` port, argv, env without `ANTHROPIC_API_KEY`, `--tools ""`,
      `--strict-mcp-config`, `--resume`, timeout, JSON parse, `/login` sentinel, auth/limit markers → typed
      failures, `status()`), `CLAUDE_PATH`/`COACH_MODEL` config; verify tests against a stub CLI script and recorded
      JSON fixtures under `__fixtures__/claude/` (success, login sentinel, error, timeout). Add
      `infrastructure/testing/fake-coach-model.ts`.
- [x] 3.2 `domain/coach/`: `clean-text` (+ untrusted fence), `game-facts` (outcome, strengths, think-time notes,
      flagged moves worst first), `prompts` (summary, mistake, chat; tintin MIT notice; `COACH_PROMPT_VERSION`);
      verify unit tests per fact rule (won on abandonment, clean conversion, quick-move note, hostile username) and
      prompt snapshot tests.
- [x] 3.3 Migration `0005_game_coach` + `sqlite-coach-repository` (texts, chat session, messages); verify
      repository tests.
- [x] 3.4 `game-coach.ts` service + worker coach jobs (after all analysis jobs; summary + ≤5 worst mistakes/blunders;
      requested ply first; skip when `aiCoach` off or status not available; keep texts unless forced/prompt
      version changed); verify service and worker tests with the fake model.
- [x] 3.5 `POST /api/games/:gameId/coach`, `coach` block in the analysis response, `coach` in the status endpoint;
      verify router tests (202, 503 unavailable, explain an inaccuracy).
- [x] 3.6 Settings `aiCoach` + `autoSyncMinutes` in the domain schema/defaults and settings screen (with coach
      status); verify settings router + screen tests for the settings delta scenarios.
- [x] 3.7 Web: summary card with `lib/coach-markdown.tsx` (no HTML), regenerate, unavailable notes; mistake
      explanation from coach text with "Explain" for inaccuracies; verify screen tests (summary ready, CLI missing,
      explain inaccuracy) and markdown renderer unit tests (bold, bullets, escapes `<script>`). Smoke: stub
      `smoke-tests/stubs/claude` via `CLAUDE_PATH`, one spec showing the summary.

## 4. Chat and scheduled sync

- [x] 4.1 `game-chat.ts` service: facts at the asked ply (MultiPV-3 + played move), chat prompt, `--resume` with
      the stored session, persist messages; `GET/POST /api/games/:gameId/chat`; verify service + router tests
      (follow-up continues session, empty question 400, timeout 503 message).
- [x] 4.2 Web "Ask your coach" panel (history, question field, "Thinking…", errors, asks about the shown ply); verify
      screen test "Ask about the selected mistake" and a smoke step.
- [x] 4.3 `sync-scheduler.ts` (interval from settings, first run one interval after start, skip when a sync runs,
      re-arm on settings change, kicks worker); verify tests with virtual time for the game-sync delta scenarios.
- [x] 4.4 End-to-end check on the isolated app (CLAUDE.md "Running the real app isolated", stub CLI): sync → analysis
      → coach → chat with the browser closed in between; capture screenshots and the server log for the PR evidence.
- [x] 4.5 Document new env vars (`STOCKFISH_PATH`, `ANALYSIS_DEPTH`, `ENGINE_WORKERS`, `ENGINE_THREADS`,
      `CLAUDE_PATH`, `COACH_MODEL`) in the README/CLAUDE.md commands section; verify `scripts/run-tests.sh --all` green.

## Workflow follow-up

- Archive the change after review; sync specs.
- Next change: Train reads `game_analysis` instead of its browser background analysis; builder/practice on the pool.
