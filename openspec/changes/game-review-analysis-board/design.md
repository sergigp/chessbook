# Design

## Review

- The game page becomes an analysis board: on `/games/:gameId` I drag 1…c5 where the game went 1…e5 and get the
  variation `1…c5` inline in the move list, a live eval bar, depth, 5 engine lines and "Back to game"; showing 13.Na4
  says "Na4 is an inaccuracy −1.16 / h3 is best −0.67 13…♛c7 …" with `?!` on a4.
- Opponent classification is derived by the server when it reads a stored analysis (Q1), not stored with a version bump
  and not computed in the browser.
- One variation, held as `{ fromPly, moves }` next to the game ply in `GameBoardState`, not a move tree; the refutation
  preview (`preview`) becomes that variation, so "Show on board" can be stepped through.
- Navigation runs over one path (game up to `fromPly`, then the variation) with the existing `useBoardNavigation`, not
  a second key handler.
- Verdict comes from the stored analysis (depth 16 on the server), not the live engine: shown at once and with the
  engine off.
- New/changed types: `GameBoardState` (changed), `GameVariation`, `GameBoardBadge`, `MoveVerdict`, `VariationCell`;
  `thresholdsBySide` moves to `classification.ts`.
- Storage and schema: none; API: `moves[].classification` of `GET /api/games/:gameId/analysis` is now set on the
  opponent's plies too (shape unchanged).
- Out of scope: saving variations, nested variations, clocks, coach changes, best/good icons (only `?!`, `?`, `??`),
  piece icons in the game move list (engine and best lines only).
- Assumptions: engine depth 18 (the app's default); a line clicked on the game whose first moves are the game's follows
  the game and makes a variation of the rest; a refutation whose first moves are the game's follows the game too;
  "Back to game" keeps the variation listed and replaying its first move from there enters it again; Home goes to the
  game's start even from a variation; flag key `games.engine`.
- Risks: 5 lines at depth 18 are slow on weak machines (the eval shows as depth grows); opponent win % are read
  rounded to 0.1, so a move on a threshold may classify one step off the side counts in the header.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the
  prose below.

## Diagrams

Colours: green = new, yellow = changed, red = removed, plain = unchanged.

```mermaid
---
title: What the game board shows
---
stateDiagram-v2
  OnGame: On the game (ply)
  InVariation: In the variation (fromPly, variationPly ≥ 1)
  [*] --> OnGame
  OnGame --> OnGame: game's next move / click a game move / ←→ Home End
  OnGame --> InVariation: other move / engine line / Show on board / click a variation move
  InVariation --> InVariation: move / engine line / ←→ End / click a variation move
  InVariation --> OnGame: Back to game / ← at its first move / Home / click a game move
  class InVariation new
  class OnGame changed
  classDef new fill:#d4f5d4,stroke:#2e7d32,color:#000
  classDef changed fill:#fff1c2,stroke:#b58900,color:#000
```

## Types & Signatures

```ts
// apps/server/src/domain/analysis/classification.ts (moved here from game-analyser.ts, exported)
/** Thresholds of each side of `game`: its player's rating (else mine from settings) and the game's speed. */
export function thresholdsBySide(
  game: Pick<Game, 'source' | 'timeClass' | 'whiteRating' | 'blackRating'>,
  settings: Settings,
): Readonly<Record<Side, Thresholds>>;
```

```ts
// apps/server/src/domain/analysis/opponent-classification.ts
/**
 * `result` with each move of `opponent` classified (`classify`) from the stored `positions` before and after it: the
 * mover's win % from `winWhite`, best when its UCI is the position's `bestUci`. My moves are left as stored.
 */
export function withOpponentClassifications(
  result: GameAnalysisResult,
  opponent: Side,
  thresholds: Thresholds,
): GameAnalysisResult;
```

```ts
// apps/web/src/lib/game-board.ts
export interface GameVariation {
  /** game plies before its first move */
  readonly fromPly: number;
  readonly moves: readonly Uci[];
}

/** What the game page's board shows. Replaces `preview` with the variation. */
export interface GameBoardState {
  /** game plies shown; while in the variation, its `fromPly` */
  readonly ply: number;
  readonly variation?: GameVariation | undefined;
  /** variation moves shown, 0 = on the game */
  readonly variationPly: number;
  /** ply of the selected flagged move */
  readonly selected?: number | undefined;
}

/** The classification glyph on the destination square of the game move shown. */
export interface GameBoardBadge {
  readonly square: string;
  readonly classification: 'inaccuracy' | 'mistake' | 'blunder';
}

export function boardAtPly(ply: number): GameBoardState;
/** The game at `ply`, keeping the variation listed, nothing selected. */
export function showGamePly(board: GameBoardState, ply: number): GameBoardState;
/** The variation after `variationPly` of its moves (clamped to 1..length). */
export function showVariationPly(board: GameBoardState, variationPly: number): GameBoardState;
/** The game at the variation's `fromPly`. */
export function backToGame(board: GameBoardState): GameBoardState;
/** Before the flagged move, selected, keeping the variation. */
export function boardAtFlag(board: GameBoardState, flag: FlaggedMove): GameBoardState;
/** After the flagged move with the refutation as the variation, shown at its end; leading game moves follow the game. */
export function boardWithRefutation(moves: readonly Uci[], flag: FlaggedMove): GameBoardState;
/**
 * Plays `played` from the position shown, showing its first move: on the game, moves equal to the game's next follow
 * it; at the variation's `fromPly`, a first move off the game equal to the variation's first enters the variation and
 * the rest plays on in it; otherwise the rest starts a new variation; in the variation, the same next move keeps it,
 * another replaces its rest.
 */
export function playOnBoard(moves: readonly Uci[], board: GameBoardState, played: readonly Uci[]): GameBoardState;
/** The moves on the board: the game's up to `ply`, then the variation's shown moves. */
export function boardLine(moves: readonly Uci[], board: GameBoardState): Uci[];
/** The navigation path: the game (`maxPly` = its length) or, in the variation, the game to `fromPly` then the variation. */
export function boardPath(board: GameBoardState, gameLength: number): { readonly ply: number; readonly maxPly: number };
/** The board at `pathPly` of `boardPath`: at or before `fromPly` on the game, after it in the variation. */
export function boardAtPathPly(board: GameBoardState, pathPly: number): GameBoardState;
/** Classification glyphs of both sides' flagged moves by the ply after them (was: my flagged moves only). */
export function moveAnnotations(analysed: readonly AnalysedMove[]): Map<number, MoveClassification>;
export function boardBadge(
  board: GameBoardState,
  moves: readonly Uci[],
  analysed: readonly AnalysedMove[],
): GameBoardBadge | undefined;
// unchanged: boardArrows (none while in the variation), refutationLine
```

```ts
// apps/web/src/lib/move-rows.ts
/** A variation move in the move list: `2…Nf6`, `3.d3`, or bare `Nc6` inside a row. */
export interface VariationCell {
  readonly label: string;
  readonly san: string;
  /** variation plies up to and including it (1 = its first move) */
  readonly ply: number;
}
export function variationCells(sans: readonly string[], fromPly: number): VariationCell[];
/** Index of the row the variation follows: the row of game ply `fromPly + 1` (the move it replaces), else the last. */
export function variationRowIndex(rows: readonly MoveRow[], fromPly: number): number;
```

```ts
// apps/web/src/lib/move-verdict.ts
export interface MoveVerdict {
  readonly played: { readonly san: string; readonly classification: MoveClassification; readonly score: Score };
  /** absent when the move played was the engine's best */
  readonly best?: { readonly san: string; readonly score: Score; readonly line: string } | undefined;
}
/** Verdict on game move `ply` (1 = White's first) from the stored analysis; undefined at ply 0 or unclassified. */
export function moveVerdict(result: GameAnalysisResult, moves: readonly Uci[], ply: number): MoveVerdict | undefined;
```

```ts
// apps/web/src/lib/analysis-labels.ts
/** `best`, `good`, `an inaccuracy`, `a mistake`, `a blunder` */
export function classificationPhrase(classification: MoveClassification): string;
```

```ts
// apps/web/src/lib/figurine-san.ts
/** `Nf3` → `♘f3` for White, `♞f3` for Black; pawn moves and castling unchanged. */
export function figurineSan(san: string, side: Side): string;
```

```ts
// apps/web/src/lib/engine-line.ts
/** `formatEngineLine` with piece icons: `13…♛c7 14.♗e2 h5`. */
export function formatFigurineLine(epd: Epd, pv: readonly string[], startPly: number, maxPlies?: number): string;
```

```ts
// apps/web/src/adapters/stockfish-engine.ts
export const ENGINE_NAME = 'Stockfish 19 Lite';
```

## Call Stack

Reading an analysis (server):

1. `GET /api/games/:gameId/analysis` → `gameAnalysisService.read(gameId)`
2. → `games.findById`, `analyses.find`, `settingsOrDefaults(await settings.get())`
3. → `withOpponentClassifications(stored.result, opposite(game.mySide), thresholdsBySide(game, settings)[opponent])`
   → `classify(winBefore, winAfter, isBest, thresholds)` per opponent ply
4. → response `{ status, result, coach }`; `game-analyser.ts` imports `thresholdsBySide` from `classification.ts`.

Playing a move (web):

1. `Chessboard onMove(uci)` (`movableColor` = side to move) → `useGameAnalysisBoard.play([uci])`
2. → `setBoard(playOnBoard(game.moves, board, [uci]))` → `boardLine` → `useSteppedLine(target)` → `Chessboard epd`
3. → `MoveList` with `currentPly` (−1 in the variation), `annotations = moveAnnotations(result.moves)` and
   `variation = { fromPly, sans, currentPly: variationPly, onSelectPly: showVariationPly }` → `variationCells`,
   `variationRowIndex`.

Engine (web):

1. `useStoredFlag('games.engine', true)` → `useStockfish(epdAfterLine(line), { enabled, multiPv: 5 })`
2. → `EvalBar` in `BoardLayout evalBar`; `GameEnginePanel` (toggle, `depth=<n> | ENGINE_NAME`, verdict, lines via
   `formatFigurineLine(epd, pv, line.length)`)
3. line click → `play(pv)` → `playOnBoard(game.moves, board, pv)`.

Verdict and badge (web):

1. on the game (`variationPly === 0`) → `moveVerdict(result, game.moves, board.ply)` → `classificationPhrase`,
   `formatScore`, `formatFigurineLine(epdBefore, positions[ply − 1].pv, ply − 1)`
2. `boardBadge(board, game.moves, result.moves)` → `Chessboard badge` (glyph over the square, `role="img"`,
   `aria-label="<classification> on <square>"`).

Navigation (web):

1. `boardPath(board, game.moves.length)` → `useBoardNavigation({ ply, maxPly, onNavigate })` and the four move buttons
   (`targetPly('Home' | 'ArrowLeft' | 'ArrowRight' | 'End', ply, maxPly)`)
2. → `setBoard(boardAtPathPly(board, target))`; "Back to game" → `backToGame(board)`; game move click →
   `showGamePly`; graph/dot → `showGamePly`; mistake select → `boardAtFlag`; "Show on board" → `boardWithRefutation`.

Coach (web): `CoachChat ply={board.ply}` (the variation's `fromPly` while in it) and `inVariation` → placeholder
"Ask about the game after <move> (not the variation)".

## Test Plan

### 1. Through the entry point

Opponent classification (`apps/server/src/application/http/game-analysis.test.ts`):
- `should classify the opponent's moves when serving an analysis` — a stored analysis where Black's win % drops 60 → 30
  is served with Black's move `blunder`, Black's other moves classified, my moves as stored.
- `should classify an opponent move that was the stored best move as best` — drop of 3 on the stored `bestUci`.
- `should classify the opponent by their own rating` — same drop, my move `inaccuracy`, the opponent's (higher rated)
  `mistake`.
- `should analyse the backlog in the background and serve the result` (existing) — `QUIET_ANALYSIS` now has the
  opponent's classifications.

Moves on the board (`apps/web/src/screens/game-screen.test.tsx`):
- `should follow the game when the game move is played` — no variation, current move is the game's next.
- `should start a variation from a game position` — board shows c5, move list shows the variation.
- `should replace the variation when another one is started`.
- `should enter the variation when its first move is played from where it starts` — back on the game after 1.e4,
  playing c5 shows the variation after 1…c5 and the move list still shows `1…c5 2.Nf3 d6`.
- `should play on and change moves inside the variation`.

Variation in the move list:
- `should show the variation after the move it replaces` — move list text order.
- `should show a variation move when clicked` — board and highlighted move.
- `should go back to the game and keep the variation listed`.

Navigation:
- `should step through the game with the arrow keys and the move buttons`.
- `should step out of the variation to the game`.
- `should jump to the game's start and the variation's end with Home and End`.
- `should disable the move buttons at the ends`.

Engine (FakeWorker answering searches):
- `should show the eval bar, depth, engine name and five lines of the position shown`.
- `should analyse the new position when stepping into the variation`.
- `should play an engine line from the position shown`.
- `should hide the engine when switched off and remember it on reload`.
- `should say when the engine cannot run`.

Verdict:
- `should show the verdict and the best move of a flagged game move` — "Bc4 is a blunder", score, "Nf3 is best", line.
- `should show only the move when the engine's move was played`.
- `should show no verdict in a variation or at the start`.
- `should show the verdict with the engine off`.

Classification icons:
- `should mark the flagged moves of both sides in the move list` (replaces `should mark my flagged moves in the move list`).
- `should show the icon of the move shown on its square`.
- `should show no icon on the board in a variation`.

Mistakes and coach:
- `should play the refutation as a variation` (replaces `should play the refutation on the board`) — board after the
  refutation, variation listed after Bc4.
- `should ask the coach about the game position a variation starts from` — placeholder and request body `{ question,
  ply }`.

### 3. Below the entry point

- `apps/web/src/lib/game-board.test.ts` (supports moves, variation list, navigation, icons, refutation):
  `should follow the game while the moves played are the game's`, `should start a variation at the first move off the
  game`, `should keep the variation when its next move is played`, `should enter the variation when its first move is played
  on the game at its start`, `should replace the rest of the variation with
  another move`, `should show the first move of a line played`, `should walk the path through the game into the
  variation`, `should go back to the game at the variation's start`, `should play the refutation as a variation after
  the moves the game shares`, `should annotate the flagged moves of both sides by the ply after them`, `should put the
  badge of a flagged game move on its destination square`, `should skip the badge in a variation and on unflagged
  moves`; existing tests updated to the new state.
- `apps/web/src/lib/move-rows.test.ts` (variation in the move list): `should number a variation from Black's move`,
  `should number a variation from White's move`, `should place the variation after the row of the move it replaces`,
  `should place a variation from the last position after the last row`.
- `apps/web/src/lib/move-verdict.test.ts` (verdict): `should give the move played and the best move with their
  scores and line`, `should give only the move when it was the engine's`, `should skip the start position and
  unclassified moves`.
- `apps/web/src/lib/analysis-labels.test.ts` (verdict): `should phrase each classification`.
- `apps/web/src/lib/figurine-san.test.ts` (engine lines): `should replace the piece letter with the side's icon`,
  `should leave pawn moves and castling unchanged`.
- `apps/web/src/lib/engine-line.test.ts` (engine lines): `should number a line with piece icons`.

### 4. End to end

- `smoke-tests/specs/game-analysis.spec.ts`, `should analyse synced games with the engine and show the analysis of
  one` (existing): after the analysis shows, drag a move off the game, see it in the move list and the eval bar and
  engine lines with the real Stockfish, click a line, click "Back to game", then ask the coach as today.
