## Review

- The game page becomes a chess.com-style review: player bars (name, rating, captured material, clock) around the board, and a panel with header, eval graph, tabs Review / Moves / Coach and a nav bar; e.g. opening a synced Chess.com game shows "sergigp (1209)" with "1:37 · 2s on this move" under the board and its key moments in Review, and playing Kg1 at the open 43.h5 moment shows a "Your line" card graded "Best move." and sends a Train answer.
- Clocks, my rating, time control and ending are added to `GET /api/games` items from the stored game and PGN, not a new endpoint or a migration (the page already reads the list; both ratings and the PGN are stored).
- A practice attempt is a Train answer for the position before the mistake (`POST /api/train/answers`, decided in Q1), not a review log: no server change for it; it reschedules that Train position and counts in the streak.
- The verdict panel is dropped; the refutation stays as "Show refutation" in the open key moment; engine facts with "Explain" replace a missing coach text; 3 engine lines, not 5 (decided in Q2).
- The selected tab lives in the URL (`?tab=`), not local state; the router state with the "My games" back link is carried along when switching tabs.
- New shared types: `PlyClock`, `ClockControl`, `GameEnding`; `GameListItem` gains `myRating`, `clockControl`, `ending`, `clocks`. No new port.
- Storage: none. Public API: additive fields on `GET /api/games` items.
- Out of scope: storing opponent clocks in the analysis, re-analysing games, any change to Train's grading or schedule, ECO codes in the Moves tab.
- Assumed: the page still opens at the off-book ply; an attempt is only a move off the game (replaying the game's move is not one); "Try <best>" leaves the attempt available; the attempt's grade comes from the engine at depth ≥ 12 on the position right after my move, and is lost if I move on first; the "Your line" card shows for any variation (coach-text ones included); while a key moment is open the off-book box is hidden (screenshot 04); suggested questions send at once; play steps 1 move/s; flip is not remembered; in a variation the clocks stay those of the game ply it starts from; a Lichess "Normal" draw has no ending; time-control labels: "10 min", "3+2", "30s".
- Risks: most of `game-screen.test.tsx` (1100 lines) is rewritten; the single engine search now serves both the Moves tab and the "Your line" grade, so a fast user can skip a grade.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the prose below.
- Decided while building: `usePracticeAttempt` also takes the variation shown (`inVariation ? variation : undefined`), so a grade is only sent for the attempted move; `BoardLayout` gains `aboveBoard`/`belowBoard` for the player bars; the test `FakeWorker` honours `MultiPV` like the engine.
- Decided in verification: the ending reads the final position through chessops, not `gameEnd`, which cannot tell stalemate from insufficient material; "Try" builds the board at the flag itself, not `play`, which plays from the shown ply; a tab change replaces the history entry, not pushes one, so Back leaves the game.

## Diagrams

Colours: green = new, yellow = changed, red = removed, plain = unchanged.

```mermaid
---
title: Game list item
---
classDiagram
  class GameListItem {
    myRating?: int
    clockControl?: ClockControl
    ending?: GameEnding
    clocks?: PlyClock[]
  }
  class PlyClock {
    clock?: number
    spent?: number
  }
  class ClockControl {
    baseSeconds: number
    incrementSeconds: number
  }
  class GameEnding {
    <<enumeration>>
  }
  GameListItem --> PlyClock
  GameListItem --> ClockControl
  GameListItem --> GameEnding
  class GameListItem:::changed
  class PlyClock:::new
  class ClockControl:::new
  class GameEnding:::new
  classDef new fill:#d4f5d4,stroke:#2e7d32,color:#000
  classDef changed fill:#fff1c2,stroke:#b58900,color:#000
  classDef removed fill:#f8d4d4,stroke:#c62828,stroke-dasharray:4,color:#000
```

## Types & Signatures

```ts
// packages/domain/src/games/ply-clock.ts
/** Clock of one ply: seconds left after it and seconds spent on it, each absent when unknown. */
export const PlyClock = z.object({ clock: z.number().optional(), spent: z.number().optional() });
export type PlyClock = z.infer<typeof PlyClock>;
```

```ts
// packages/domain/src/games/clock-control.ts
export const ClockControl = z.object({ baseSeconds: z.number().positive(), incrementSeconds: z.number().min(0) });
export type ClockControl = z.infer<typeof ClockControl>;
```

```ts
// packages/domain/src/games/game-ending.ts
export const GameEnding = z.enum([
  'checkmate',
  'resignation',
  'time',
  'abandonment',
  'stalemate',
  'agreement',
  'repetition',
  'insufficient-material',
  'fifty-move-rule',
]);
export type GameEnding = z.infer<typeof GameEnding>;
```

```ts
// packages/domain/src/games/game-list-item.ts (added fields)
myRating: z.number().int().optional(),
clockControl: ClockControl.optional(),
ending: GameEnding.optional(),
/** one per ply, both sides; absent when the PGN has no %clk */
clocks: z.array(PlyClock).optional(),
```

```ts
// apps/server/src/domain/pgn/pgn-clocks.ts (its ClockControl interface is replaced by the shared schema's type)
import type { ClockControl } from '@chessbook/domain/games/clock-control';
```

```ts
// apps/server/src/domain/games/ply-clocks.ts
/** `moveClock` of every ply from the PGN's %clk and TimeControl; undefined when no ply has a reading. */
export function plyClocksOf(pgn: string, plyCount: number): PlyClock[] | undefined;
```

```ts
// apps/server/src/domain/games/game-ending.ts
/** From the PGN's Termination (Chess.com wording, Lichess "Time forfeit"/"Abandoned"), else the final position and result. */
export function gameEndingOf(game: Pick<Game, 'pgn' | 'result'>, finalEpd: Epd): GameEnding | undefined;
```

```ts
// apps/server/src/domain/games/game.ts
export function myRatingOf(game: Game): number | undefined;
```

```ts
// apps/web/src/lib/player-clocks.ts
export interface PlayerClocks {
  readonly white?: number | undefined;
  readonly black?: number | undefined;
  /** spent on the latest move shown when it is mine */
  readonly mySpent?: number | undefined;
}
/** Clocks at `ply` game plies played: each side's after its latest move, else the base time. */
export function playerClocks(
  clocks: readonly PlyClock[] | undefined,
  control: ClockControl | undefined,
  ply: number,
  mySide: Side,
): PlayerClocks;
```

```ts
// apps/web/src/lib/clock-format.ts
/** `1:37`, `10:00`, `1:02:03`, `0:09.5` under ten seconds */
export function formatClock(seconds: number): string;
/** `2s`, `22s`, `1m 05s` */
export function formatSpent(seconds: number): string;
```

```ts
// apps/web/src/lib/captured-material.ts
export interface CapturedMaterial {
  /** opponent pieces this side captured, pawns first */
  readonly captured: readonly PieceRole[];
  /** material lead, 0 unless this side is ahead */
  readonly lead: number;
}
export function capturedMaterial(epd: Epd): Readonly<Record<Side, CapturedMaterial>>;
```

```ts
// apps/web/src/lib/game-header.ts
/** `Won · resignation · 10 min · Dec 13 · White`, unknown parts left out */
export function gameHeaderLine(game: GameListItem, now: Date): string;
/** `10 min`, `3+2`, `30s` */
export function clockControlLabel(control: ClockControl): string;
```

```ts
// apps/web/src/lib/review-counts.ts
export interface ReviewCount {
  readonly label: string; // `2 blunders`, `1 mistake`, `22 best`
  readonly classification: MoveClassification;
}
export function reviewCounts(result: GameAnalysisResult, side: Side): ReviewCount[];
/** `Accuracy 90.8% you 89.0% A_R_S_H_O` parts */
export function accuracyLine(result: GameAnalysisResult, side: Side, opponent: string): string;
```

```ts
// apps/web/src/lib/key-moments.ts
export interface KeyMoment {
  readonly flag: FlaggedMove;
  readonly glyph: string; // `??`
  readonly move: string; // `43. h5`
  readonly best: string; // `best Kg1`
  readonly evals: string; // `+4.1 → −3.8`, or the win-% drop `−18.3`
  readonly clock?: string | undefined; // `1:37`
  /** `You played it in 2s with 1:37 left.` */
  readonly played?: string | undefined;
}
export function keyMoments(result: GameAnalysisResult, clocks: readonly PlyClock[] | undefined): KeyMoment[];
```

```ts
// apps/web/src/lib/your-line.ts
export type YourLineVerdict =
  | { readonly kind: 'graded'; readonly grade: TrainGrade; readonly text: string } // `Best move. Keeps +4.1; the game move dropped to −3.8.`
  | { readonly kind: 'checking' }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'unknown' }; // no stored score for the game position
export interface YourLineInput {
  readonly moves: readonly Uci[];
  readonly result: GameAnalysisResult | undefined;
  readonly variation: GameVariation;
  /** engine score of the position after the variation's first move, once at depth ≥ 12 */
  readonly firstMoveScore: Score | undefined;
  readonly engineAvailable: boolean;
}
/** `43. Kg1 instead of 43. h5??` */
export function yourLineTitle(
  moves: readonly Uci[],
  sans: readonly string[],
  analysed: readonly AnalysedMove[] | undefined,
  variation: GameVariation,
): string;
export function yourLineVerdict(input: YourLineInput): YourLineVerdict;
```

```ts
// apps/web/src/lib/practice-attempt.ts
/** The open key moment a move played on `board` attempts, unless already attempted or the move is the game's. */
export function attemptedMoment(
  board: GameBoardState,
  moves: readonly Uci[],
  played: readonly Uci[],
  flagged: readonly FlaggedMove[],
  attempted: ReadonlySet<number>,
): FlaggedMove | undefined;
```

```ts
// apps/web/src/lib/move-times.ts
export interface MoveTime {
  readonly label: string; // `22s`
  /** 0–1 of the game's longest move */
  readonly share: number;
}
export function moveTimes(clocks: readonly PlyClock[] | undefined): (MoveTime | undefined)[];
```

```ts
// apps/web/src/lib/coach-questions.ts
export function suggestedQuestions(shownMoveIsMyFlag: boolean): string[];
/** `at 43. h5`, `at 10… O-O`, `at the start` */
export function askedAtLabel(ply: number, sans: readonly string[]): string;
```

```ts
// apps/web/src/lib/game-tab.ts
export const GameTab = z.enum(['review', 'moves', 'coach']);
export type GameTab = z.infer<typeof GameTab>;
/** review for a missing or unknown value */
export function gameTabOf(param: string | null): GameTab;
```

```ts
// apps/web/src/lib/game-board.ts (changed)
/** Opens `flag`, or closes it when it is the open one (the board stays). */
export function toggleFlag(board: GameBoardState, flag: FlaggedMove): GameBoardState;
// playOnBoard and backToGame keep `selected` (the open key moment) instead of dropping it.
```

```ts
// apps/web/src/hooks/use-autoplay.ts
export interface Autoplay {
  readonly playing: boolean;
  toggle(): void;
  stop(): void;
}
/** Steps `onNavigate(ply + 1)` every second until `maxPly`. */
export function useAutoplay(
  path: { readonly ply: number; readonly maxPly: number },
  onNavigate: (ply: number) => void,
): Autoplay;
```

```ts
// apps/web/src/hooks/use-practice-attempt.ts
export interface PracticeAttempt {
  /** call before a move is played on the board */
  onPlay(board: GameBoardState, played: readonly Uci[]): void;
  readonly status: 'none' | 'pending' | 'saved' | { readonly error: string };
}
/** Grades the attempt once `yourLineVerdict` is graded and sends it with `useAnswerTrainPuzzle`. */
export function usePracticeAttempt(
  game: GameListItem,
  flagged: readonly FlaggedMove[],
  verdict: YourLineVerdict | undefined,
  variation: GameVariation | undefined,
): PracticeAttempt;
```

```ts
// apps/web/src/routes.ts
game: (gameId: string, options?: { readonly tab?: GameTab }) => string,
```

Removed: `apps/web/src/lib/move-verdict.ts`, `components/games/analysis-header.tsx`, `mistakes-list.tsx`,
`game-engine-panel.tsx`, `game-move-controls.tsx` (replaced by the components named in the Call Stack).

## Call Stack

**Game list** — `GET /api/games` → `gamesRouter` → `GameLister.list()` → `toListItem(game, openingBook, analysis)`:
`pliesOf(game.pgn)` → `myRatingOf(game)`, `pgnClockControl(game.pgn)`, `plyClocksOf(game.pgn, plies.length)` (→
`pgnClocks`, `moveClock` per ply), `gameEndingOf(game, plies.at(-1)?.epdAfter ?? START_EPD)` (→ chessops position: checkmate, stalemate, insufficient
material).

**Page** — `GameScreen` → `useGames()` → `GameBoard({ game })`:

- `useSearchParams()` → `gameTabOf(params.get('tab'))`; tab change → `setSearchParams({ tab }, { state, replace: true })`.
- `useGameAnalysisBoard(game.moves, view.startPly)` → `{ board, line, path, show, goTo, play }`; `flipped` local state.
- `useStockfish(pickedEpd, { enabled: engineEnabled || board.variationPly > 0, multiPv: 3 })`.
- `components/games/player-bar.tsx` ×2 ← `playerClocks(game.clocks, game.clockControl, board.ply, game.mySide)`,
  `capturedMaterial(epd)`, `formatClock`, `formatSpent`.
- `components/games/game-header.tsx` ← `gameHeaderLine(game, new Date())`, back link from router state.
- `EvalGraph` (moved into the panel), `Tabs`, then one of `review-tab.tsx`, `moves-tab.tsx`, `coach-tab.tsx`.
- `components/games/game-nav-bar.tsx` ← `path`, `goTo`, `useAutoplay(path, goTo)`, `onFlip`.

**Review** — `review-tab.tsx` ← `reviewCounts(result, mySide)`, `CoachSummary` (one line while `board.selected`
is set), off-book box (`offBookText`, `gameView`), `your-line-card.tsx` when `board.variationPly > 0` ←
`yourLineTitle(...)`, `yourLineVerdict({ firstMoveScore: engine at variationPly 1 and depth ≥ 12, ... })`, engine
lines; `key-moments.tsx` ← `keyMoments(result, game.clocks)`; row click → `show(toggleFlag(board, flag))`; "Try" →
`show(playOnBoard(game.moves, boardAtFlag(board, flag), [flag.bestUci]), true)` (no `onPlay` of the attempt); "Show refutation" → `show(boardWithRefutation(...), true)`; "Ask
the coach" → `show(boardAtPly(flag.ply + 1))`, `setTab('coach')`, focus the field.

**Practice attempt** — `Chessboard.onMove(uci)` → `attempt.onPlay(board, [uci])` → `attemptedMoment(board,
game.moves, [uci], flagged, attempted)` → remembers `{ flag, epdBefore: epdAfterLine(moves.slice(0, flag.ply)) }` →
`play([uci])`; when `yourLineVerdict(...)` turns `graded` for that variation → `useAnswerTrainPuzzle().mutate({
puzzleId: epdBefore, grade })` → `POST /api/train/answers` → status `saved` / `{ error }` → card text.

**Moves** — `moves-tab.tsx` ← `accuracyLine(result, mySide, game.opponent)`, engine `Toggle` (`useStoredFlag
('games.engine')`), engine lines (3), "Back to game" when in a variation, `MoveList` with new optional `times:
moveTimes(game.clocks)`.

**Coach** — `coach-tab.tsx` (from `CoachChat`) ← `askedAtLabel(questionPly, game.sanMoves)`,
`suggestedQuestions(shown move is my flagged move)`; chip click → `useAskCoach().mutate({ question, ply })`.

## Test Plan

### 1. Through the entry point

Behaviour: the game list carries ratings, clocks and time control (`apps/server/src/application/http/games.test.ts`)

- `it('should list my rating with the opponent rating')` — both ratings in the item.
- `it('should list the clock and time spent of every ply of both sides')` — the `600+5` scenario, whole `clocks`.
- `it('should list an empty clock where a move has no reading')` — `{}` entry, next same-side ply without `spent`.
- `it('should list no clocks for a game without clock readings')` — no `clocks`, no `clockControl`.

Behaviour: the game list says how the game ended (`games.test.ts`)

- `it('should list how a chess.com game ended from its termination')` — "won on time" → `time`.
- `it('should list a checkmate read from the final position')` — Lichess "Normal" mate → `checkmate`.
- `it('should list a decisive game without mate as a resignation')`.
- `it('should list no ending for a draw of unknown kind')`.

Behaviour: header and off-book box (`apps/web/src/screens/game-screen.test.tsx`)

- `it('should show the opening, result, ending, time control, date and colour')`.
- `it('should link to the game on its site')` — "Open on Lichess" href.
- `it('should go back to the list with its filters after switching tab')`.
- `it('should show a mistake before it is played with both arrows and link to practise its line')`.
- `it('should show a gap after the opponent move and build from there')`.
- `it('should show the final position of a game that stayed in book without an off-book box')`.

Behaviour: page errors (`game-screen.test.tsx`)

- `it('should say if the games cannot be loaded')`.
- `it('should say the game was not found')`.

Behaviour: player bars (`game-screen.test.tsx`)

- `it('should show both players with their ratings')` — top opponent, bottom me; name only without rating.
- `it('should show the clocks at the move shown and my time on it')`.
- `it('should update the clocks when stepping through the game')`.
- `it('should show the base time before the first move')`.
- `it('should show the captured pieces and material lead of the position shown')` — game and variation.
- `it('should show no clock for a game without clocks')`.

Behaviour: tabs (`game-screen.test.tsx`)

- `it('should open on the Review tab')`.
- `it('should keep the selected tab in the URL')` — click Moves → `tab=moves`, re-render keeps it.
- `it('should open the Review tab for an unknown tab')`.
- `it('should keep the eval graph on every tab')`.

Behaviour: Review counts and analysis state (`game-screen.test.tsx`)

- `it('should show my error counts and best moves')`.
- `it('should ask to analyse an old game and show it once done')`.
- `it('should say the analysis failed')`.

Behaviour: coach summary in Review (`game-screen.test.tsx`)

- `it('should show the coach summary with its bold moves and bullets')`.
- `it('should show only the first paragraph of a long summary until read in full')`.
- `it('should show a short summary whole')`.
- `it('should not offer to regenerate a finished summary')`.
- `it('should try again to write a failed summary')`.
- `it('should say how to get the coach when the Claude CLI is missing and still list the key moments')`.

Behaviour: key moments (`game-screen.test.tsx`)

- `it('should list my flagged moves with the best move, evals and my clock')`.
- `it('should show a mate in the evals of a key moment')`.
- `it('should show the win drop if an evaluation is missing')`.
- `it('should say well played without flagged moves')`.
- `it('should mark the flagged moves of both sides in the move list')` — opponent's blunder not a key moment.
- `it('should show the position after a flagged move when its dot is clicked')`.

Behaviour: open key moment (`game-screen.test.tsx`)

- `it('should show the position before the move with both arrows and its explanation')` — incl. "You played it in…".
- `it('should show the facts and ask the coach to explain them')`.
- `it('should collapse the summary and hide the off-book box while a moment is open')`.
- `it('should close an open moment when clicked again')`.
- `it('should try the best move on the board without recording practice')`.
- `it('should play the refutation as a variation')`.

Behaviour: ask the coach from a moment (`game-screen.test.tsx`)

- `it('should open the Coach tab at the position after the moment with the field focused')`.

Behaviour: "Your line" card (`game-screen.test.tsx`)

- `it('should compare my move with the game move once the engine has checked it')`.
- `it('should say it is checking my move until the engine reaches depth 12')`.
- `it('should run the engine for the line when it is switched off')`.
- `it('should say the engine cannot run and give no grade')`.
- `it('should go back to the game with the key moment open again')`.
- `it('should name my move without the game move after the last move')`.

Behaviour: practice attempt (`game-screen.test.tsx`)

- `it('should record the best move tried at an open moment as practice')` — request body `{ puzzleId, grade: 'best' }`, "Counted as practice".
- `it('should record a move graded by the engine once it is checked')`.
- `it('should record only the first attempt at a moment')`.
- `it('should not record a move played without an open moment')`.
- `it('should not record the game move played again')`.
- `it('should say if the practice could not be saved')`.

Behaviour: Moves tab (`game-screen.test.tsx`)

- `it('should show my accuracy and the opponent on one line')`.
- `it('should show the time spent on each move with a bar')`.
- `it('should show no move times for a game without clocks')`.

Behaviour: variation in the Moves tab's move list (`game-screen.test.tsx`) — kept, reached through the Moves tab

- `it('should show the variation after the move it replaces')`.
- `it('should show a variation move when clicked')`.
- `it('should go back to the game and keep the variation listed')`.
- `it('should keep the variation listed when a mistake is selected')`.

Behaviour: engine lines in the Moves tab (`game-screen.test.tsx`)

- `it('should show the eval bar, depth, engine name and three lines of the position shown')`.
- `it('should analyse the new position when stepping into the variation')`.
- `it('should keep analysing the position picked while a coach-text move is hovered')`.
- `it('should play an engine line from the position shown')`.
- `it('should ignore an engine line clicked while the board is still stepping')`.
- `it('should colour the score of each line by the side ahead')`.

Behaviour: engine switch (`game-screen.test.tsx`)

- `it('should hide the engine when switched off and remember it on reload')`.
- `it("should not say the engine can't run when switched off")`.
- `it('should say when the engine cannot run')`.

Behaviour: stepping through the game (`game-screen.test.tsx`) — kept, with the nav bar's buttons

- `it('should step through the game with the arrow keys and the move buttons')`.
- `it('should step out of the variation to the game')`.
- `it("should jump to the game's start and the variation's end with Home and End")`.
- `it('should show the last move at once when jumping to it')`.
- `it('should disable the move buttons at the ends')`.

Behaviour: play and flip (`game-screen.test.tsx`)

- `it('should play the game one move per second until paused')` — fake timers.
- `it('should stop playing when navigating or at the last move')`.
- `it('should flip the board and swap the player bars')`.

Behaviour: Coach tab (`game-screen.test.tsx`)

- `it('should ask about the position shown and show the answer')`.
- `it('should name the game move asked about from a variation')`.
- `it('should send a suggested question')`.
- `it('should offer why a move is bad only on my flagged move')`.
- `it('should say why the coach is unavailable')`.

Behaviour: moves on the board, board icon and coach texts (`game-screen.test.tsx`) — the existing tests of the
`GameScreen moves`, `GameScreen board icon`, `GameScreen moves in coach texts` and `GameScreen variations in coach
texts` groups are kept with their names; those that read the move list open the Moves tab first, those that read a
mistake explanation open the key moment. Deleted: the `GameScreen verdict` group, `should list the mistakes before
the chat with the coach`, and `should explain a selected mistake before it is played` / `should explain a mistake
without a refutation line if the engine found none` (replaced by the open key moment tests).

### 3. Below the entry point

- `apps/server/src/domain/games/game-ending.test.ts` — `it('should map every chess.com termination')` (the nine strings), `it('should read lichess time forfeit and abandonment')`, `it('should fall back to the final position for an unknown termination')`; supports "how the game ended".
- `apps/web/src/lib/player-clocks.test.ts` — `it('should give each side its clock after its latest move')`, `it('should give the base time before a side moved')`, `it('should give my time spent only when the latest move is mine')`, `it('should give no clocks without readings')`; supports player bars.
- `apps/web/src/lib/clock-format.test.ts` — `it('should format minutes, hours and tenths under ten seconds')`, `it('should format time spent in seconds and minutes')`.
- `apps/web/src/lib/captured-material.test.ts` — `it('should list captured pieces pawns first')`, `it('should give the lead to the side ahead only')`, `it('should ignore promoted pieces beyond the starting set')`.
- `apps/web/src/lib/game-header.test.ts` — `it('should join the known parts of the header')`, `it('should label each ending')`, `it('should label time controls with and without increment')`; supports header.
- `apps/web/src/lib/review-counts.test.ts` — `it('should count my classifications in singular and plural')`, `it('should format the accuracy line')`.
- `apps/web/src/lib/key-moments.test.ts` — `it('should describe a key moment with evals and clock')`, `it('should fall back to the win drop')`, `it('should leave out unknown clock parts')`.
- `apps/web/src/lib/your-line.test.ts` — `it('should title my move with the game move and its glyph')`, `it('should grade my move against the stored best score')`, `it('should word kept and dropped evals')`, `it('should be checking without a score and unavailable without an engine')`; supports the card and the attempt.
- `apps/web/src/lib/practice-attempt.test.ts` — `it('should attempt the open moment from its position')`, `it('should skip the game move, other positions and attempted moments')`.
- `apps/web/src/lib/move-times.test.ts` — `it('should share each time against the longest move')`, `it('should skip moves without a time')`.
- `apps/web/src/lib/coach-questions.test.ts` — `it('should suggest why a move is bad only on my flagged move')`, `it('should label the position asked about')`.
- `apps/web/src/lib/game-tab.test.ts` — `it('should parse a known tab and default to review')`.
- `apps/web/src/lib/game-board.test.ts` — add `it('should toggle the open flag')`, `it('should keep the open flag through a variation and back to the game')`.

### 4. End to end

- `smoke-tests/specs/game-review.spec.ts` — `test('should review a Chess.com game with clocks, ratings and material and practise a key moment')`: sync `hero-…` on Chess.com, open the game vs villain2, assert both bars' names, ratings and clocks ("10:00", then a clock after stepping), captured material after a capture, the header line; once analysed open the first key moment, drag a legal move other than the game's, see the "Your line" card with 3 lines and "Counted as practice", "Back to game"; switch to Moves (`tab=moves`, time bars) and Coach (field reads "at …").
- `smoke-tests/specs/game-analysis.spec.ts` — updated steps: accuracy/counts through Review and Moves tabs, "Key moments" instead of "Mistakes", 3 engine lines in Moves, the chat in the Coach tab.
- `smoke-tests/specs/games.spec.ts` — updated: off-book box text and "Open on Lichess" link on the new page.
