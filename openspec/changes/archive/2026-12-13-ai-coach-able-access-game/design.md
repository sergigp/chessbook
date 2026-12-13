# Design

## Review

- The game chat prompt gains my think time per move, read from the stored PGN's `[%clk]` comments: asking "where did I spend most of my time?" about a Chess.com 3+0 game now sends `The user's think time …: 1.e4 2s (2m58s left), 2.Nf3 13s (2m45s left), 3.Bc4 1m20s (1m25s left)` plus the longest thinks and the average, and the coach can answer.
- Fetching is not the bug: Chess.com's public API PGN already carries `[%clk]` and the client stores it verbatim (its adapter test asserts the whole PGN); the chat simply never received the clocks.
- Think time computed from the PGN in the chat, not read from the stored analysis, so it works before a game is analysed and needs no analysis version bump.
- Chat only, not the end-of-game summary: changing the summary facts would bump `COACH_PROMPT_VERSION` and rewrite every stored summary through the CLI.
- My moves only, not the opponent's: the question is about my time, and it keeps the prompt short.
- The block's own header tells the model to use it for time questions, not `POSITION_ROLE`, which the mistake prompt shares and is versioned.
- New: `TimedMove`, `timeUsageFacts`; changed: `ChatPromptInput.timeUsage`. Storage, schema and HTTP API: none.
- Out of scope: the summary and mistake explanations, the opponent's clock, any UI; no smoke test, since the chat UI flow is unchanged and the stub CLI ignores the prompt.
- Assumed (no question asked): the three bullet points above (chat only, my moves only, from the PGN).
- Risk: a long game adds ~1–2 KB to each chat prompt; accepted.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the prose below.

## Types & Signatures

```ts
// apps/server/src/domain/coach/time-usage.ts
/** One of my moves with its clock: `12.Nf3`, seconds spent (unknown for a first move without time control), seconds left. */
export interface TimedMove {
  readonly label: string;
  readonly spent?: number | undefined;
  readonly clock: number;
}

/**
 * The think-time block of the chat prompt, undefined without timed moves:
 *   The user's think time on each of their moves (time spent, then clock left after the move); use it for questions about time or the clock:
 *   1.e4 2s (2m58s left), 2.Nf3 13s (2m45s left), 3.Bc4 1m20s (1m25s left)
 *   Longest thinks: 3.Bc4 1m20s, 2.Nf3 13s, 1.e4 2s.
 *   Average 32s per move; 1m25s left after the last move.
 * A move without `spent` is listed as `1.e4 (2m58s left)` and left out of the longest thinks (top 3, ties by earlier
 * move) and the average; with no `spent` at all the longest-thinks line is omitted and the last line is only
 * `1m25s left after the last move.`.
 * Durations use `formatSeconds`.
 */
export function timeUsageFacts(moves: readonly TimedMove[]): string | undefined;
```

```ts
// apps/server/src/domain/coach/prompts.ts
export interface ChatPromptInput {
  // … unchanged fields
  /** the think-time block, placed after the speed line */
  readonly timeUsage?: string | undefined;
}
```

## Call Stack

`POST /api/games/:gameId/chat { question, ply }`

- `application/http/games` chat route → `GameChat.ask(gameId, { question, ply })`
  - `promptFor(game, asked, question)`
    - `mainLineOf(game.pgn)` → `{ plies, headers }` (already called)
    - `myTimedMoves(game, line)` (private in `game-chat.ts`): `pgnClocks(game.pgn)`, `clockControlOf(headers.get('TimeControl'))`, then for each ply of `game.mySide`, `moveClock(clocks, index, control)` → `TimedMove` with `moveNumberLabel(index, '...') + san`, skipping moves without a clock
    - `timeUsageFacts(timedMoves)` → `timeUsage`
    - `chatPrompt({ game, epd, positionFacts, lastMove, question, timeUsage })`
  - `answerOf` → `CoachModel.chat(prompt, session)` (unchanged)

## Test Plan

1. Through the entry point (`apps/server/src/application/http/game-analysis.test.ts`, `describe('game chat endpoints')`)
   - Behaviour: the chat is told my think time
     - `it('should tell the chat my think time on each move, my longest thinks and my average')`: a Chess.com game (`chesscom:…`, `[TimeControl "180"]`, `%clk` 0:02:58 / 0:02:45 / 0:01:25 on my moves, opponent's clocks too), not analysed; the prompt's think-time lines equal the three lines of the spec scenario exactly, with only my moves.
     - `it('should tell the chat my think time as Black')`: same with me as Black; labels are `1...e5` style.
     - `it('should leave out the time spent on my first move if the time control is unknown')`: `[TimeControl "-"]`; first move listed with clock only, excluded from longest thinks and average.
     - `it('should not tell the chat any think time if the game has no clocks')`: the existing unclocked game; no prompt line starts with `The user's think time`.
3. Below the entry point (`apps/server/src/domain/coach/time-usage.test.ts`, supports "the chat is told my think time")
   - `it('should list the three longest thinks with the earlier move first on a tie')`
   - `it('should skip the longest thinks and the average if no move has a time spent')`
   - `it('should write nothing without timed moves')`
