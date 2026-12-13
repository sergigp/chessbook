# Tasks

## Walking skeleton

- [x] Create `TimedMove` and `timeUsageFacts` in `apps/server/src/domain/coach/time-usage.ts` (body returns `undefined`), add the optional `timeUsage` to `ChatPromptInput` and place it after the speed line in `chatPrompt` (`apps/server/src/domain/coach/prompts.ts`), and have `game-chat.ts` build my `TimedMove`s from the PGN (`myTimedMoves`) and pass `timeUsageFacts(...)` as `timeUsage`. Done when `pnpm check` is green with no new tests.

## Behaviour

- [ ] The chat is told my think time (`apps/server/src/application/http/game-analysis.test.ts`, `describe('game chat endpoints')`):
  - `should tell the chat my think time on each move, my longest thinks and my average`
  - `should tell the chat my think time as Black`
  - `should leave out the time spent on my first move if the time control is unknown`
  - `should not tell the chat any think time if the game has no clocks`
  - supporting, in `apps/server/src/domain/coach/time-usage.test.ts`: `should list the three longest thinks with the earlier move first on a tie`, `should skip the longest thinks and the average if no move has a time spent`, `should write nothing without timed moves`

## Verification

- [ ] Run `pnpm build`, `scripts/run-tests.sh --lint` and `scripts/run-tests.sh --coverage --e2e`; all green.
- [ ] Against the real program: start the app isolated as in `CLAUDE.md` ("Running the real app isolated"), but with `CLAUDE_PATH` pointing at a throwaway script in the run's temp dir (never in the repo, never the real `claude`) that answers `--version` like `smoke-tests/stubs/claude`, appends each `-p` prompt to `$RUN/prompts.txt` and prints the same success JSON. Through the API only: `PATCH /api/settings {"onboarded":true,"chesscomUsername":"hero","aiCoach":true}`, `POST /api/games/sync`, pick a `chesscom:` game from `GET /api/games`, `POST /api/games/<id>/chat {"question":"where did I spend most of my time?","ply":10}`. Assert `200` and that `prompts.txt` holds the `The user's think time` header, a move list with `s left)` entries, a `Longest thinks:` line and an `Average … per move;` line matching that game's `%clk` values in `smoke-tests/stubs/fixtures/chesscom-archive-2026-11.json`. Then kill the pids and remove the temp dir.
