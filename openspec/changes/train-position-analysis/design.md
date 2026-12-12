# Design

## Review

- Failed training positions explain themselves and every finished position can be analysed: I fail 2.Ke2 after
  1.e4 e5 and see "Your move Ke2: -2.00 · Best Nf3: +0.50", "Refutation: 2…d5 3.exd5 Qxd5" with "Show on board", and
  "Analyse" turns the board into a free analysis board with eval bar and 3 engine lines.
- Explanation = scores + refutation + one deterministic reason sentence (Q1 b), not an LLM text: no network, no key.
- Analysis after every finished position, solved or failed (Q2 a); free board with eval bar, top 3 lines, free moves,
  move list, reset (Q3 a), not a variation tree nor the game's earlier moves.
- Analysis inline in the session view (local state in the puzzle view), not a new route that would lose the session.
- My move's score is carried in the train reducer (`moveScores`), not re-searched, so the scores show without the engine
  and match the grade.
- Two sequential depth-16 foreground searches (refutation, then best line); the analysis engine (depth 18, multi-PV 3)
  waits for them, not three searches pre-empting each other on the one worker.
- Reasons only claim what lines prove: mate scores and material at the end of capped lines (10 plies, +1 to answer a
  capture); nothing proven → no sentence, not a guess.
- New types: `MistakeReason`, `LostPiece`, `MistakeReasonInput`, `MaterialCount`, `PieceRole`, `AnalysisLine`,
  `MistakeExplanation`, `AnalysisBoard`; changed: `TrainState` (`moveScores`), `TrainEvent` (`score`),
  `StockfishOptions` (`multiPv`).
- Storage, schema, public API: none; web only, no new dependency.
- Out of scope: variation tree, the game's earlier moves, arrows for engine lines, explanation for opening positions
  (their reason is "not your repertoire") and for solved positions, LLM text.
- Assumptions: scores are from White's view like the eval bar; explanation/refutation depth 16 (`LINE_DEPTH`),
  analysis depth 18 (app default); refutation shown up to 8 plies; Analyse starts where the feedback board is (before
  my last move); the e2e fails a blunder or missed chance of the stub's Chess.com games with the move played in the game.
- Risks: depth-16 searches add 1–3 s before the refutation shows (feedback is shown at once); material detectors can
  be wrong if a capped line stops mid-tactic (the +1 recapture ply and "no rule → no sentence" limit it).
- Decided while building: `positionAfter` moved to `lib/position-after.ts`, not left in the train puzzle hook, so `lib/analysis-line.ts` can use it.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the prose below.

## Diagrams

Colours: green = new, yellow = changed, red = removed, plain = unchanged.

```mermaid
---
title: Training board modes once a position ends
---
stateDiagram-v2
  Playing --> Feedback: position ends
  Feedback --> Explaining: failed, not opening, engine available
  Explaining --> Feedback: refutation and best-line searches end
  Feedback --> Analysing: "Analyse" / "Show on board"
  Explaining --> Analysing: "Analyse" (engine waits for the explanation)
  Analysing --> Feedback: "Close analysis"
  Feedback --> [*]: "Next position"
  Analysing --> [*]: "Next position"
  class Explaining new
  class Analysing new
  class Feedback changed
  classDef new fill:#d4f5d4,stroke:#2e7d32,color:#000
  classDef changed fill:#fff1c2,stroke:#b58900,color:#000
  classDef removed fill:#f8d4d4,stroke:#c62828,stroke-dasharray:4,color:#000
```

## Types & Signatures

```ts
// apps/web/src/lib/material-balance.ts
export type PieceRole = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen';
/** Piece counts per side (kings left out). */
export type MaterialCount = Readonly<Record<Side, Readonly<Record<PieceRole, number>>>>;
/** Plies of a line measured before its material is read. */
export const LINE_MATERIAL_MAX_PLIES = 10;

export function materialCount(epd: Epd): MaterialCount;
/** Material at the end of `line` from `epd`: at most LINE_MATERIAL_MAX_PLIES, one more when the last one captures and the line goes on. Undefined if a move is illegal. */
export function materialAfterLine(epd: Epd, line: readonly string[]): MaterialCount | undefined;
/** `side`'s material minus the opponent's, pawn 1, knight 3, bishop 3, rook 5, queen 9. */
export function materialBalance(count: MaterialCount, side: Side): number;
```

```ts
// apps/web/src/lib/mistake-reason.ts
export type LostPiece = 'queen' | 'rook' | 'knight' | 'bishop' | 'exchange' | 'pawn' | 'two pawns' | 'material';

export type MistakeReason =
  | { readonly kind: 'allows-mate'; readonly moves: number }
  | { readonly kind: 'missed-mate'; readonly moves: number }
  | { readonly kind: 'loses'; readonly piece: LostPiece }
  | { readonly kind: 'missed-win'; readonly piece: LostPiece };

export interface MistakeReasonInput {
  readonly side: Side;
  /** the position before my move */
  readonly epd: Epd;
  readonly moveUci: string;
  /** engine score (White's view) of the position after my move */
  readonly refutationScore: Score | undefined;
  /** engine line from the position after my move */
  readonly refutation: readonly string[];
  /** the step's best score (White's view) */
  readonly bestScore: Score | undefined;
  /** engine line from the position before my move, starting with the best move */
  readonly bestLine: readonly string[];
}

/** The first rule that holds: allows mate, missed mate, loses material, missed winning material; undefined if none. */
export function mistakeReason(input: MistakeReasonInput): MistakeReason | undefined;
/** `Allows mate in 2`, `Missed mate in 3`, `Loses a knight`, `Missed winning the exchange`… */
export function mistakeReasonText(reason: MistakeReason): string;
```

```ts
// apps/web/src/lib/engine-line.ts
/** Numbered SAN of `pv` from `epd`, at most `maxPlies` (default 8): `2…d5 3.exd5 Qxd5`. `startPly` = plies played before `epd` (0 = initial position). Stops at the first illegal move. */
export function formatEngineLine(epd: Epd, pv: readonly string[], startPly: number, maxPlies?: number): string;
```

```ts
// apps/web/src/lib/analysis-line.ts
/** The analysis board's single line: moves from `start` and the ply shown (0 = start). */
export interface AnalysisLine {
  readonly start: Epd;
  readonly moves: readonly Uci[];
  readonly ply: number;
}

export function analysisLine(start: Epd, moves?: readonly Uci[], ply?: number): AnalysisLine;
export function analysisEpd(line: AnalysisLine): Epd;
/** Plays `moves` after the shown ply and shows the first: the same next move keeps the rest of the line, a different one replaces it. */
export function playAnalysisMoves(line: AnalysisLine, moves: readonly Uci[]): AnalysisLine;
export function goToAnalysisPly(line: AnalysisLine, ply: number): AnalysisLine;
```

```ts
// apps/web/src/lib/train-copy.ts (added)
/** `Your move Ke2: -2.00 · Best Nf3: +0.50`; `–` for an unknown score. */
export function mistakeScoresLabel(moveSan: string, moveScore: Score | undefined, bestSan: string, bestScore: Score | undefined): string;
```

```ts
// apps/web/src/lib/train-reducer.ts (changed)
export interface TrainState {
  // …existing fields
  /** score (White's view) each graded move of mine was graded with, parallel to stepGrades */
  readonly moveScores: readonly (Score | undefined)[];
}
export type TrainEvent =
  | { readonly type: 'moved'; readonly uci: string; readonly grade: TrainGrade | undefined; readonly score?: Score }
  | { readonly type: 'checked'; readonly grade: TrainGrade; readonly score?: Score };
// …other events unchanged
```

```ts
// apps/web/src/hooks/use-stockfish.ts (changed)
export interface StockfishOptions {
  // …existing fields
  /** principal variations to search, default 1; `lines` holds them best first */
  readonly multiPv?: number;
}
```

```ts
// apps/web/src/hooks/use-mistake-explanation.ts
export interface MistakeExplanation {
  /** `Your move Ke2: -2.00 · Best Nf3: +0.50` */
  readonly scores: string;
  /** true until both searches ended (false without the engine) */
  readonly searching: boolean;
  readonly reason?: string;
  /** my move then the engine's line, for the analysis board */
  readonly refutationMoves?: readonly Uci[];
  /** `2…d5 3.exd5 Qxd5` */
  readonly refutationText?: string;
}

/** Undefined unless the position ended failed and is not an opening position. */
export function useMistakeExplanation(puzzle: TrainPuzzle, state: TrainState): MistakeExplanation | undefined;
```

```ts
// apps/web/src/hooks/use-analysis-board.ts
export interface AnalysisBoard {
  readonly line: AnalysisLine;
  readonly epd: Epd;
  readonly sans: readonly string[];
  readonly engine: StockfishState;
  play(moves: readonly Uci[]): void;
  goTo(ply: number): void;
  reset(): void;
}

/** Line, engine (depth 18, 3 lines, while `engineEnabled`) and ←/→/Home/End of the training analysis board, from `start` (and `initialMoves` shown at ply 1) while `open`. */
export function useAnalysisBoard(start: Epd, options: { readonly open: boolean; readonly engineEnabled: boolean; readonly initialMoves?: readonly Uci[] }): AnalysisBoard;
```

Components (props left to building): `components/train/train-explanation.tsx` (`TrainExplanation`: scores, reason,
"Analysing your move…", refutation and "Show on board"), `components/train/train-analysis-panel.tsx`
(`TrainAnalysisPanel`: engine lines as buttons, "Back to the position", "Close analysis", engine-unavailable note);
changed: `train-feedback.tsx` ("Analyse", the explanation), `train-puzzle-view.tsx` (analysis mode: board movable for
the side to move, eval bar, move list with `startPly`).

## Call Stack

Failed position → explanation:

- `TrainPuzzleView` → `useTrainPuzzle.move(uci)` → `dispatch({ type: 'moved', uci, grade, score: knownScore(...) })`
  (or the check effect → `dispatch({ type: 'checked', grade, score: toScore(engine) })`) → `trainReducer` → `graded`
  appends `score` to `moveScores`, `phase: 'finished'`.
- `TrainPuzzleView` → `useMistakeExplanation(puzzle, state)`:
  - failed = `!isSolved(positionGrade(stepGrades))`, `puzzle.kind !== 'opening'`, else `undefined`;
  - `epd = positionAfter(puzzle.id, moves.slice(0, -1))`, `moveUci = moves.at(-1)`;
  - `useStockfish(positionAfter(puzzle.id, moves), { enabled, depth: LINE_DEPTH })` (refutation), then
    `useStockfish(epd, { enabled: refutationDone, depth: LINE_DEPTH })` (best line);
  - `mistakeScoresLabel(san(moveUci), moveScores.at(-1), san(solution[2·step]), bestScores[step])`;
  - when both done: `mistakeReason({ side, epd, moveUci, refutationScore, refutation: pv, bestScore, bestLine })` →
    `materialAfterLine` / `materialBalance` → `mistakeReasonText`; `formatEngineLine(epdAfterMove, pv, startPly + 1)`.
- `TrainFeedback` → `TrainExplanation` renders it; "Show on board" → `onShowOnBoard(refutationMoves)`.

Analysis board:

- "Analyse" / "Show on board" → `TrainPuzzleView` `setAnalysis({ open: true, initialMoves })` →
  `useAnalysisBoard(positionAfter(puzzle.id, moves.slice(0, -1)), { open, engineEnabled: !explanation?.searching,
  initialMoves })` → `analysisLine(start, initialMoves, initialMoves ? 1 : 0)`;
  `useStockfish(analysisEpd(line), { enabled: open && engineEnabled, multiPv: 3 })`;
  `useBoardNavigation({ ply, maxPly: moves.length, enabled: open, onNavigate: goTo })`.
- `BoardLayout` with `Chessboard epd={board.epd} lastMove onMove={(uci) => board.play([uci])}` (no `movableColor`:
  side to move), `EvalBar` from `board.engine` when available, `MoveList sans startPly onSelectPly={board.goTo}`.
- `TrainAnalysisPanel` lines: `board.engine.lines` → `formatScore(line)` + `formatEngineLine(board.epd, line.pv,
  startPly + ply)`; click → `board.play(line.pv)`; "Back to the position" → `board.reset()`; "Close analysis" →
  `setAnalysis({ open: false })`.
- "Next position" → `dispatch({ type: 'next' })` → `TrainSessionView` remounts the puzzle view (analysis state gone).

## Test Plan

1. Through the entry point (`apps/web/src/screens/train-screen.test.tsx`, fake worker answering by position)
   - Scores and refutation of a failed move
     - `it('should show my move and the best move scores after a failed position')`
     - `it('should show the engine refutation of a failed move')`
     - `it('should say the move is being analysed until the refutation is found')`
     - `it('should show the scores without a refutation if the engine cannot run')`
     - `it('should not explain a solved position')`
     - `it('should not explain a failed opening position')`
   - Reason of a failed move
     - `it('should say a failed move loses a piece')`
     - `it('should say a failed move allows mate')`
     - `it('should say a failed move missed a mate')`
     - `it('should say a failed move missed winning material')`
     - `it('should give no reason if the lines prove none')`
   - Open and close the analysis board
     - `it('should open the analysis board after a solved position')`
     - `it('should open the analysis board after a failed position at the position before my move')`
     - `it('should show the refutation on the analysis board')`
     - `it('should go back to the feedback board when the analysis is closed')`
     - `it('should go to the next position from the analysis board')`
   - Moves on the analysis board
     - `it('should play moves for both sides on the analysis board')`
     - `it('should step through the analysis moves with the arrow keys')`
     - `it('should replace the rest of the line when another move is played')`
     - `it('should go back to the training position')`
   - Engine on the analysis board
     - `it('should show the evaluation and three engine lines')`
     - `it('should play an engine line when clicked')`
     - `it('should wait for the explanation before analysing')`
     - `it('should analyse without the engine')`
   - Existing test updated: `it('should check an unknown move with the engine')` now expects
     `['go depth 12', 'go depth 16']` (the failed move's refutation search starts).
3. Below the entry point
   - `apps/web/src/lib/material-balance.test.ts` (supports Reason): `it('should count the pieces of each side')`,
     `it('should measure material at the end of a short line')`, `it('should stop a long line after ten plies')`,
     `it('should take one more ply to answer a capture on the tenth')`, `it('should skip a line with an illegal move')`,
     `it('should weigh the material from either side')`.
   - `apps/web/src/lib/mistake-reason.test.ts` (supports Reason): `it('should say a move allows mate')`,
     `it('should say a move missed a mate')`, `it('should prefer allowing mate over a missed mate')`,
     `it('should name the queen, a rook, a knight and a bishop lost')`, `it('should name the exchange lost')`,
     `it('should name one or two pawns lost')`, `it('should name a bishop lost with a pawn')`,
     `it('should say material if no piece fits')`, `it('should say a move missed winning a rook')`,
     `it('should prefer a loss over a missed win')`, `it('should ignore a missed win my move also gets')`,
     `it('should give no reason if nothing is proven')`, `it('should word every reason')`.
   - `apps/web/src/lib/engine-line.test.ts` (supports Scores and refutation, Engine on the analysis board):
     `it('should number a line from White')`, `it('should number a line from Black')`,
     `it('should stop after the plies asked')`, `it('should stop at an illegal move')`.
   - `apps/web/src/lib/analysis-line.test.ts` (supports Moves on the analysis board):
     `it('should play a move after the shown ply')`, `it('should keep the line if the next move is played')`,
     `it('should replace the rest of the line with another move')`, `it('should play several moves and show the first')`,
     `it('should go to a ply within the line')`.
   - `apps/web/src/lib/train-copy.test.ts` (supports Scores and refutation): `it('should label my move and the best move scores')`,
     `it('should label an unknown score')`.
   - `apps/web/src/lib/train-reducer.test.ts` (supports Scores and refutation): `it('should keep the score of each graded move')`.
4. End to end
   - `smoke-tests/specs/train.spec.ts` › `should train a position from my synced games`: walks the session in order
     until both are done. The first blunder or missed chance (the target) is failed with the game's `playedUci`:
     "Your move …: … · Best …: …", "Refutation: …" and, after "Show on board", a move list starting with the played
     move. The first other puzzle is played with its solution: today's asserts, then "Analyse" shows the "Engine
     evaluation" meter and engine lines, a clicked line fills the move list, "Close analysis". Every other puzzle
     before them is played with its solution.
