## Review

- Game review and Train tweaks: interactive moves in coach texts, collapsed summary without Regenerate, clickable game rows, and a full-screen Train session with an always-on analysis board, common replies, a site analysis link and session progress. Example: hovering `15...Nxe4` in the coach summary shows the position after it; failing a Train position shows the eval bar, 3 engine lines, "Common replies" and a failed pip at once.
- Moves in text are matched by move number + SAN against the game (`coachTextParts`), not by asking the coach for structured output; unnumbered moves stay inert.
- A non-game numbered move previews its whole variation (all its tokens show the line's end, blue arrows), not each token up to itself (Q1 answer a).
- Hover previews are drawn at once (a `hovered` board state over the committed one), not through `useSteppedLine`'s animation.
- The Train route leaves the `GamesLayout` layout route; `TrainScreen` draws the extracted `GamesHeader` itself for the overview, not a header hidden by a flag from a child route.
- Common replies come from a new `GET /api/positions/explorer?line=` (band only, cache first within the network budget), not the repertoire-bound position report and not masters (Q2 answer a).
- Gamification is client-only: pips, done/solved/failed counts, summary with accuracy, per kind, best run and streak (Q3 answer a); no storage.
- New/changed types: `CommonMove`, `CommonMovesResponse`, `CommonMoveFinder`, `PositionsRouterDeps.commonMoves`, `CoachTextPart`, `CoachMoveTarget`, `CoachPreview`, `GameBoardState.variation`, `TrainState.results`, `TrainSessionProgress`, `TrainSessionSummary`.
- Storage: none. Public API: `GET /api/positions/explorer` added.
- Out of scope: stored session history, XP/levels, masters replies, moves without a move number, changes to the overview screen.
- Assumptions: chat answers get interactive moves too; the site link opens the training position (not the shown analysis ply) with `&flip=true` / `?color=black` for Black; the summary preview is the first paragraph clamped to 4 lines, "Show more" when there is more than one block or the first may take more than 4 lines (estimated at 45 characters a line, kept low so a needless "Show more" beats hidden text; each list item starts a line); the session panel's back button returns to the overview; common replies show the top 5; a failed explorer request just hides the section; Train panel sections use the game page's `PanelSection`.
- Risks: the coach may write moves in forms the parser misses (they stay inert); a run of moves split by bold markers stays one run (runs are read across a block's spans, then cut back at each span's bounds); the 4-line estimate is by characters, so a summary that just fits may still offer "Show more"; Lichess has no band games for most middlegame positions, so common replies are often hidden.
- Decided while building: a clicked coach-text move keeps the selected mistake, not a bare board, so the explanation it was clicked in does not close.
- Decided in verification: a coach-text move clicked while previewed is shown at once (`useSteppedLine`'s `instant`), not replayed from the committed ply; runs of moves are read across a block's spans (`coachPiecesParts`); the summary preview estimates lines instead of counting 320 characters.
- Decided in verification: `siteAnalysisUrl` takes the domain's `GameSourceName`, not a `GameSource` type, which does not exist.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the prose below.

## Diagrams

Colours: green = new, yellow = changed, red = removed, plain = unchanged.

```mermaid
---
title: Common moves endpoint
---
classDiagram
  class CommonMove
  class CommonMovesResponse
  class CommonMoveFinder
  class PositionsRouterDeps
  class ExplorerClient
  class SettingsRepository
  class TimeBudget
  CommonMovesResponse --> CommonMove
  PositionsRouterDeps --> CommonMoveFinder
  CommonMoveFinder --> ExplorerClient
  CommonMoveFinder --> SettingsRepository
  CommonMoveFinder --> TimeBudget
  CommonMoveFinder ..> CommonMove
  classDef new fill:#d4f5d4,stroke:#2e7d32,color:#000
  classDef changed fill:#fff1c2,stroke:#b58900,color:#000
  classDef removed fill:#f8d4d4,stroke:#c62828,stroke-dasharray:4,color:#000
  class CommonMove:::new
  class CommonMovesResponse:::new
  class CommonMoveFinder:::new
  class PositionsRouterDeps:::changed
```

## Types & Signatures

```ts
// packages/domain/src/explorer/common-move.ts
/** A move of the band explorer at a position; `results` from White's view. */
export const CommonMove = z.object({ uci: Uci, san: San, games: z.number().int().min(1), results: Results });
export type CommonMove = z.infer<typeof CommonMove>;
```

```ts
// packages/domain/src/explorer/common-moves-response.ts
export const CommonMovesResponse = z.object({ moves: z.array(CommonMove), pending: z.boolean() });
export type CommonMovesResponse = z.infer<typeof CommonMovesResponse>;
```

```ts
// apps/server/src/domain/services/common-move-finder.ts
export interface CommonMoveFinderDeps {
  readonly explorer: ExplorerClient;
  readonly settings: SettingsRepository;
  readonly budget: TimeBudget;
}

export interface CommonMoves {
  /** most played first, only moves with games */
  readonly moves: CommonMove[];
  /** not cached and not fetched within the budget; fetching in the background */
  readonly pending: boolean;
}

export interface CommonMoveFinder {
  /** Band explorer moves at the position reached by `line`: cache first, then Lichess within the budget. */
  find(line: Line): Promise<Result<CommonMoves, IllegalLine>>;
}

export function createCommonMoveFinder(deps: CommonMoveFinderDeps): CommonMoveFinder;
```

```ts
// apps/server/src/application/http/positions.ts
export interface PositionsRouterDeps {
  // …existing
  readonly commonMoves: CommonMoveFinder;
}
```

```ts
// apps/web/src/lib/coach-moves.ts
/** Where an interactive move takes the game board: a game ply, or a variation from the position after `ply` plies. */
export type CoachMoveTarget =
  | { readonly kind: 'ply'; readonly ply: number }
  | { readonly kind: 'variation'; readonly ply: number; readonly moves: readonly Uci[] };

export type CoachTextPart =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'move'; readonly text: string; readonly target: CoachMoveTarget };

/** The game the text is about: its moves and their SAN, by ply. */
export interface CoachGame {
  readonly moves: readonly Uci[];
  readonly sans: readonly string[];
}

/** Splits a text run into plain text and numbered moves resolved against the game (game ply or variation). */
export function coachTextParts(text: string, game: CoachGame): CoachTextPart[];

/**
 * `coachTextParts` for consecutive pieces of one text (the spans of a block): runs of moves are found over the whole
 * text, so a run split by bold markers stays one run, then the parts are cut back at each piece's bounds.
 */
export function coachPiecesParts(pieces: readonly string[], game: CoachGame): CoachTextPart[][];
```

```ts
// apps/web/src/lib/coach-markdown.ts
export interface CoachPreview {
  readonly blocks: readonly CoachBlock[];
  /** there is more than the preview shows */
  readonly truncated: boolean;
}

/** The collapsed summary: its first block; truncated when there are more blocks or the first may not fit its lines. */
export function coachPreview(text: string): CoachPreview;
```

```ts
// apps/web/src/hooks/use-stepped-line.ts
/** …; any change while `instant` is true is shown at once (a coach-text move clicked while previewed). */
export function useSteppedLine<T>(target: readonly T[], stepMs?: number, instant?: boolean): SteppedLine<T>;
```

```ts
// apps/web/src/lib/coach-view.ts
export interface CoachSummaryView {
  // …existing
  readonly action: 'Try again' | undefined;
}
```

```ts
// apps/web/src/lib/game-board.ts
export interface GameBoardState {
  // …existing
  /** the preview is a variation from the text: drawn with an arrow per move */
  readonly variation?: boolean | undefined;
}

export interface GameBoardArrow {
  readonly from: string;
  readonly to: string;
  readonly brush: 'red' | 'green' | 'blue';
}

/** The board a coach-text move points at. */
export function boardAtTarget(target: CoachMoveTarget): GameBoardState;
```

```ts
// apps/web/src/lib/train-reducer.ts
export interface TrainState {
  // …existing
  /** solved or not, per finished position, by index */
  readonly results: readonly boolean[];
}
```

```ts
// apps/web/src/lib/train-session-progress.ts
export type PipState = 'todo' | 'current' | 'solved' | 'failed';

export interface TrainSessionProgress {
  readonly pips: readonly PipState[];
  readonly done: number;
  readonly solved: number;
  readonly failed: number;
}

/** Pips and counts of a session of `total` positions at `current` (undefined once over). */
export function trainSessionProgress(
  total: number,
  results: readonly boolean[],
  current: number | undefined,
): TrainSessionProgress;
```

```ts
// apps/web/src/lib/train-session-summary.ts
export interface KindResult {
  readonly kind: TrainPuzzleKind;
  readonly solved: number;
  readonly total: number;
}

export interface TrainSessionSummary {
  readonly solved: number;
  readonly total: number;
  /** solved / total, 0..100 rounded */
  readonly accuracy: number;
  /** kinds present in the session, in the order blunder, missed-chance, ordinary, opening */
  readonly byKind: readonly KindResult[];
  readonly bestRun: number;
}

export function trainSessionSummary(puzzles: readonly TrainPuzzle[], results: readonly boolean[]): TrainSessionSummary;
```

```ts
// apps/web/src/lib/train-copy.ts
/** `Blunders 2/3`, `Missed chances 1/1`, `Ordinary 0/2`, `Opening 2/2` */
export function kindResultLabel(result: KindResult): string;
```

```ts
// apps/web/src/lib/site-analysis-url.ts
/** The site's analysis board at `epd`, flipped for Black: chess.com `analysis?fen=`, Lichess `analysis/standard/`. */
export function siteAnalysisUrl(source: GameSourceName, epd: Epd, side: Side): string;
```

## Call Stack

Common moves endpoint:

1. `GET /api/positions/explorer?line=` → `positionsRouter` (`validator('query', LineQuery)`) →
   `deps.commonMoves.find(line)`.
2. `find` → `walkLine(line)` (IllegalLine → 400) → `ratingBandFor(settingsOrDefaults(await settings.get()))` →
   `explorer.lichess(epd, band, { cacheOnly: true })` → on miss `budget.within(explorer.lichess(epd, band))` → still
   missing: `explorer.prefetch([{ source: 'lichess', epd, band }])`, `pending = explorer.isPending(request)`.
3. Moves: `position.moves` mapped to `{ uci, san, games: totalGames(results), results }`, games > 0, sorted by games
   descending → `c.json({ moves, pending }, 200)`.
4. Wired in `apps/server/src/app-composition.ts`: `createCommonMoveFinder({ explorer, settings: settingsRepository,
budget: networkBudget })`.

Interactive coach moves (game page):

1. `GameBoard` holds `board` (committed) and `hovered: GameBoardState | undefined`; `shown = hovered ?? board`;
   the chessboard line is `boardLine(game.moves, hovered)` when hovering (no stepping), else `useSteppedLine`'s line;
   a coach-text `onSelect` sets `jumped` so `useSteppedLine(target, STEP_MS, jumped)` shows the clicked board at once
   (a move list or mistake pick clears it and steps as before).
2. `GameBoard` passes `{ game: { moves, sans }, onPreview, onSelect }` to `CoachSummary`, `MistakesList` (coach text
   and `FactsView`) and `CoachChat`, which pass it to `CoachMarkdown` / the facts lines.
3. `CoachMarkdown` → `coachBlocks(text)` (or `coachPreview(text).blocks` collapsed) → per paragraph or list item,
   `coachPiecesParts(spans.map(text), game)` reads runs over all its spans and cuts the parts back per span, bold
   kept → `CoachMoveParts`; facts lines and chat use `CoachMoveText` → `coachTextParts(text, game)`. A `move` part is
   an inline `<button>`: `mouseenter`/`focus` → `onPreview(boardAtTarget(target))`; `mouseleave`/`blur` →
   `onPreview(undefined)`; `click` → `onSelect(boardAtTarget(target))` (sets `board`, clears `hovered`).
4. `coachTextParts` (also under `coachPiecesParts`, on the joined pieces): finds runs of moves (`<n>.`/`<n>...`/`<n>…` + SAN, then whitespace-separated SAN or numbered
   SAN); the first token's ply comes from its number; tokens equal to the game's SAN at their ply → `ply` targets
   (ply + 1); from the first that differs, moves are played with `playSan` from `epdAfterLine(moves.slice(0, ply))`
   until one is illegal → all of them share one `variation` target `{ ply, moves }`; an illegal first token → text.
5. `boardArrows(shown, …)`: `shown.variation` → one blue arrow per preview move; otherwise as today.
   `MoveList currentPly` uses `shown`.

Collapsed summary:

1. `CoachSummary` → `coachSummaryView(coach)` (`action` only 'Try again' after failure → `requestCoach.mutate({ force:
true })`) → collapsed: `coachPreview(text)` blocks (CSS clamp 4 lines) + "Show more" when `truncated`; expanded:
   all blocks + "Show less" (local state).
2. `GameBoard` panel order: details, "AI coach", "Mistakes", "Ask your coach".

Games table row:

1. `GamesTable` `<tr onClick={() => navigate(routes.game(id), { state: { from } })}>`; the "Review" link stays.

Train session:

1. `appRoutes`: `paths.train` moves out of the `GamesLayout` children, next to `paths.game`. `GamesLayout` renders
   `GamesHeader` + `Outlet`.
2. `TrainScreen`: no session → `GamesHeader` + overview in the games page frame; session → `TrainSessionView`
   (`onExit = session.reset`) rendered directly in the shell's main area.
3. `TrainSessionView` → `trainReducer` (`graded` appends to `results` when a position finishes; `next` keeps it) →
   `TrainPuzzleView({ puzzle, state, total, streak, onExit, … })` or, when over, `TrainSummary({ summary:
trainSessionSummary(puzzles, state.results), progress: trainSessionProgress(n, results, undefined), streak,
onRestart, onExit })`.
4. `TrainPuzzleView` → `SidePanel title="Train" subtitle="Position i of n" onBack={onExit}` → `SessionProgress`
   (`trainSessionProgress(total, state.results, state.index)`) → prompt / `TrainFeedback` → when finished
   `TrainAnalysisPanel` (engine lines, "Back to the position") → `CommonReplies`.
5. `useAnalysisBoard(positionAfter(puzzle.id, moves.slice(0, -1)), { open: finished, engineEnabled:
!explanation?.searching, initialMoves })`; "Show on board" sets `initialMoves`. Finished board = analysis
   chessboard, with the best-move green arrow while `line.ply === 0`.
6. `CommonReplies` → `useCommonMoves([...puzzle.line, ...moves.slice(0, -1), ...analysis.line.moves.slice(0,
analysis.line.ply)])` (`queries/positions.ts`, polls with `pendingPollDelay` while `pending`) →
   `getCommonMoves(line)` (`api/positions.ts`, parses `CommonMovesResponse`) → top 5 rows (SAN, games, `WdlBar`);
   click → `analysisBoard.play([uci])`.
7. `TrainFeedback` link → `siteAnalysisUrl(puzzle.game.source, trainingEpd, puzzle.mySide)`, `target="_blank"`, text
   `Analyse on ${gameSiteName(source)}`; the "Analyse" button and `onAnalyse` go.

## Test Plan

1. Through the entry point

   Common moves endpoint (`apps/server/src/application/http/positions.test.ts`):
   - `should list the band moves of a position most played first`: cached explorer position → 200, whole body with
     SAN, games, results, `pending: false`.
   - `should leave out explorer moves without games`: a 0-game move is not in `moves`.
   - `should answer pending and fetch the moves in the background if they are not cached`: unseeded fake,
     `settledOnlyBudget` → `{ moves: [], pending: true }`, `explorer.prefetched` holds the lichess request with the
     band.
   - `should answer no moves for a position without games`: seeded empty position → `{ moves: [], pending: false }`.
   - `should fail to list the moves of an illegal line`: unmigrated database → 400 `{ error: 'Illegal line' }`.

   Games table row (`apps/web/src/screens/games-screen.test.tsx`):
   - `should open a game page by clicking anywhere on its row`: click the opponent cell on `/games?filter=gap` → game
     page shown, "My games" links to `/games?filter=gap`.

   Coach summary (`apps/web/src/screens/game-screen.test.tsx`; replaces `should regenerate the summary`):
   - `should show only the first paragraph of a long summary until it is expanded`: Show more → all paragraphs + Show
     less → collapsed again.
   - `should show a short summary whole`: no "Show more".
   - `should offer to show more of a one-paragraph summary longer than 4 lines`.
   - `should not offer to regenerate a finished summary`.
   - `should try again to write a failed summary`: error shown; "Try again" sends the coach request with `force: true`.
   - `should list the mistakes before the chat with the coach`: section headings order.

   Game moves in coach texts (`apps/web/src/screens/game-screen.test.tsx`):
   - `should preview a game move of the summary while it is hovered`: hover → position after it and move list
     current; unhover → previous position.
   - `should keep the position of a clicked game move`.
   - `should preview each game move that follows a numbered one`.
   - `should preview a game move of a coach explanation`.
   - `should preview a game move of a coach answer`.
   - `should leave a move without a number as plain text`: no button for it.

   Variations in coach texts (`apps/web/src/screens/game-screen.test.tsx`):
   - `should show a clicked game move at once without replaying the moves before it`.
   - `should keep a variation going across bold markers`.
   - `should preview a suggested variation from the position before it`: hover any token → line end shown.
   - `should preview the best line of a mistake as a variation`: `FactsView` "Best was …" line.
   - `should keep a clicked variation until a ply is picked`.
   - `should end a variation at its first illegal move`.
   - `should leave an illegal numbered move as plain text`.

   Full-screen session (`apps/web/src/screens/train-screen.test.tsx`):
   - `should train without the My games header`: header and tabs gone, "Train" panel shown.
   - `should go back to the overview from a session`: back button → overview under the header.

   Session progress and summary (`apps/web/src/screens/train-screen.test.tsx`; extends `should summarise the session
and train again`):
   - `should mark each position solved or failed as the session goes`: pips' accessible names + counts line.
   - `should summarise accuracy, results per kind and best run`.
   - `should go back to the overview after the summary`.

   Analysis after a position (`apps/web/src/screens/train-screen.test.tsx`; the `analysis board` tests drop the
   "Analyse" click; `should go back to the feedback board when the analysis is closed` is deleted):
   - `should show the analysis board as soon as a position is solved`: eval bar, empty move list, no Analyse/Close.
   - `should show the analysis board at the position before a failed move`.
   - `should start the analysis search only after the explanation's searches`.
   - `should link to the chess.com analysis board at the training position`: href for a black-side Chess.com puzzle.
   - `should link to the Lichess analysis board at the training position`: replaces the "Open the game on Lichess"
     assert in `should show the best move and the game after a position`.

   Common replies (`apps/web/src/screens/train-screen.test.tsx`, explorer seeded through `api.app.explorer`):
   - `should list the common replies of the analysed position`: top 5, most played first, games and results bar.
   - `should play a common reply on the analysis board`: board and the next position's replies.
   - `should hide the common replies if the position has no games`.
   - `should say the common replies are loading while they are pending`.

2. Below the entry point
   - `apps/web/src/lib/coach-moves.test.ts` (supports game moves and variations in coach texts): `should resolve a
numbered white move of the game`, `should resolve a numbered black move with dots or an ellipsis`, `should
resolve the moves following a numbered move`, `should ignore annotations and check marks`, `should turn a legal
non-game move and its followers into one variation`, `should end a variation at an illegal move`, `should leave
unnumbered and illegal moves as text`, `should end a run at punctuation`, `should keep a run going across pieces and cut its parts back at their
bounds`, `should cut a move written across two pieces into both`.
   - `apps/web/src/lib/coach-markdown.test.ts` (collapsed summary): `should preview the first block of a long text`,
     `should not truncate a single short block`, `should truncate a single paragraph that may take more than 4 lines`,
     `should truncate a single list that may take more than 4 lines, each item on a line of its own`.
   - `apps/web/src/hooks/use-stepped-line.test.tsx` (clicked coach move): `should show an extended line at once if asked
     to`.
   - `apps/web/src/lib/coach-view.test.ts` (no regenerate): `should offer no action for a done summary`, `should offer
to try again after a failure`.
   - `apps/web/src/lib/game-board.test.ts` (variations): `should point a game move at the ply after it`, `should
draw a blue arrow per move of a variation`.
   - `apps/web/src/lib/train-reducer.test.ts` (progress): `should record each finished position's result`, `should
keep the results on the next position`.
   - `apps/web/src/lib/train-session-progress.test.ts` (progress): `should mark finished, current and pending
positions`, `should count done, solved and failed`, `should have no current position once over`.
   - `apps/web/src/lib/train-session-summary.test.ts` (summary): `should compute the accuracy rounded`, `should group
results by kind in a fixed order`, `should find the best run of solved positions`, `should give no best run
without a solved position`.
   - `apps/web/src/lib/train-copy.test.ts` (summary): `should label the result of each kind`.
   - `apps/web/src/lib/site-analysis-url.test.ts` (analysis link): `should build a chess.com analysis url from the
fen`, `should flip the chess.com board for black`, `should build a lichess analysis url`, `should flip the lichess
board for black`.

3. End to end
   - `smoke-tests/specs/games.spec.ts` `should sync games, filter those that left the repertoire and review one`:
     opens rival1's game by clicking its row's opponent cell instead of the "Review" link.
   - `smoke-tests/specs/game-analysis.spec.ts` `should analyse synced games with the engine and show the analysis of
one`: the Claude stub's summary names `3.Bb5`; hovering it shows its position, clicking keeps it.
   - `smoke-tests/specs/train.spec.ts` `should train a position from my synced games`: no "Analyse"/"Close analysis"
     clicks; the analysis board, engine lines and "Analyse on …" link show once a position ends; the progress line
     counts the finished positions; the remaining positions are solved to the summary ("Solved", "Accuracy") and
     "Back to Train" shows the overview.
