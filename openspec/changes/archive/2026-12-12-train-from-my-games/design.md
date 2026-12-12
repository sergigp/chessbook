## Review

- A Train section trains positions of my last 100 games: open `/train`, see "Analysed 34/100 games · 12 positions ready", start, and get 10 mixed positions graded Best/Good/Inaccuracy/Mistake, the game shown after each, rescheduled by FSRS.
- Selection is recomputed on the server from stored data (games, `eval_cache`, `train_line`, repertoire moves) on each request, not kept in a puzzle table: nothing goes stale after a sync or a repertoire edit.
- The browser works through `work` the server hands out one game at a time, not a client-side queue: the server alone decides what is done, so a reload resumes exactly.
- Positions are scored at depth 12 through `POST /api/positions/evaluation` with `source: "train"`, not through `useRecordBrowserEvaluation`, whose depth-16 rule suits one live position; forcing lines are precomputed during analysis (multi-PV 2, depth 16) and stored, not searched live between moves.
- Train scores are a `train` source in `eval_cache`, not a separate table: Train reads every source, the `Evaluator` (builder, autofill, coverage, overview, evaluation endpoint) treats a `train`-only position as unevaluated and asks the cloud, and any other source replaces a `train` row whatever its depth (`replacesEvaluation`).
- Grading runs in the browser, which holds the scores and the engine; the server receives only the final grade. The engine adapter gains background priority and multi-PV, not a second worker.
- New types: shared `Score`, `TrainPuzzleKind`, `TrainGrade`, `TrainLine`, `TrainWork`, `TrainOverview`, `TrainPuzzle`, `TrainPuzzleGame`, `ScoredMove`, `TrainSession`, `TrainAnswer`, `TrainAnswerResult`, thresholds in `train-thresholds.ts`, `Evaluation.source` gains `train`; server `replacesEvaluation`, `SrsSchedule`, `TrainCard`, `TrainAnswerLog`, `TrainCandidate`, `TrainPosition`, `TrainCatalog`; ports `TrainLineRepository`, `TrainCardRepository`, `TrainAnswerLogRepository`, `EvaluationRepository.findMany`; `EvaluationRecorder.record` takes the source and reads the repository, not the `Evaluator`.
- Storage and API: migration `0002_train` (`train_line`, `train_card`, `train_review_log`); `GET /api/train/overview`, `POST /api/train/sessions|answers|lines`; `POST /api/positions/evaluation` accepts an optional `source` (`browser` default, `train`), `eval_cache.source` may hold `train` (text column, no migration); Lichess sync sends `evals=true`; additive edits to `app.ts`, `app-composition.ts`, `migrations.ts`, `database-schema.ts`, `srs-card.ts`.
- Out of scope: re-asking a failed position in the same session, practice reset clearing train cards, server Stockfish, back-filling `%eval` into stored games, re-tagging depth-12 `browser` rows an earlier build of this branch may have stored.
- Assumptions: thresholds blunder ≥15, missed chance +15 then −10, Best <1, Good <5, Inaccuracy <10, only move ≥10 gap, decided ≥90/≤10 on both sides, 2 ordinary per game from ply 16 spaced 10; depths 12/16; persistent streak; solved → Good, failed → Again; one position per EPD; unknown move without engine taken back; retry after 30 s.
- Risks: analysing 100 games takes many minutes in the browser (≈8 000 positions), eased by newest-first order and `%eval`; each request re-parses up to 100 PGNs; depth-12 scores are noisy.
- Decided while building: a delivered checkmate is scored `cp: ±CHECKMATE_CP` (win chance 100/0), not as a mate, which carries no sign for the mated side.
- Decided in verification: `puzzleStart` returns `lastMove: undefined` for a position at ply 0, not always a move; the catalog parses `%eval` in `buildTrainCatalog` and `knownMoves` falls back to the played move's `%eval` and to a finished position's score, not only stored evaluations.
- Decided in planning (round after verification, F2): Train's shallow scores never replace or block the cloud evaluation; a `train` source tag, not a separate store, per the human's comment.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the prose below.

## Diagrams

Colours: green = new, yellow = changed, red = removed, plain = unchanged.

```mermaid
---
title: Stored tables
---
erDiagram
  game ||--o{ train_card : "positions of (by epd)"
  game ||--o{ train_line : "positions of (by epd)"
  train_card ||--o{ train_review_log : "answers (by epd)"
  game ||--o{ eval_cache : "positions of (by epd)"
  eval_cache {
    text epd PK
    integer depth
    text source "cloud | local | browser | train (new value)"
  }
  game {
    text id PK
  }
  train_line {
    text epd PK
    text moves_json
    text scores_json
    text computed_at
  }
  train_card {
    text epd PK
    integer state
    real stability
    real difficulty
    text due_at
    text last_review_at
    integer reps
    integer lapses
    integer learning_steps
    integer scheduled_days
  }
  train_review_log {
    integer id PK
    text epd
    text grade
    text answered_at
  }
  classDef new fill:#d4f5d4,stroke:#2e7d32,color:#000
  classDef changed fill:#fff1c2,stroke:#b58900,color:#000
  class train_line,train_card,train_review_log new
  class eval_cache changed
```

(Relationships are logical: positions are joined by normalised EPD, no foreign keys.)

```mermaid
---
title: A training position in the browser
---
stateDiagram-v2
  [*] --> Context: show position one ply before
  Context --> Awaiting: opponent's last move animated
  Awaiting --> Checking: move without known score
  Checking --> Awaiting: engine unavailable (move taken back)
  Checking --> Graded: score at depth 12
  Awaiting --> Graded: solution, repertoire or known move
  Graded --> Replying: Best solution move, line continues
  Replying --> Awaiting: engine reply animated
  Graded --> Finished: failed, or last/alternative move
  Finished --> [*]: answer sent, Next position
  classDef new fill:#d4f5d4,stroke:#2e7d32,color:#000
  class Context,Awaiting,Checking,Graded,Replying,Finished new
```

```mermaid
---
title: Server train types
---
classDiagram
  class TrainCatalog { totalGames; analysedGames; work; positions }
  class TrainPosition { candidate; game; plies; line?; repertoireUcis }
  class TrainCandidate { epd; kind; gameId; ply }
  class TrainLine { epd; moves; scores }
  class TrainCard { epd; SrsSchedule fields }
  class SrsSchedule
  class SrsCard { moveId }
  class TrainAnswerLog { epd; grade; answeredAt }
  TrainCatalog --> TrainPosition
  TrainPosition --> TrainCandidate
  TrainPosition --> TrainLine
  TrainCard --|> SrsSchedule
  SrsCard --|> SrsSchedule
  classDef new fill:#d4f5d4,stroke:#2e7d32,color:#000
  classDef changed fill:#fff1c2,stroke:#b58900,color:#000
  class TrainCatalog,TrainPosition,TrainCandidate,TrainLine,TrainCard,SrsSchedule,TrainAnswerLog new
  class SrsCard changed
```

## Types & Signatures

```ts
// packages/domain/src/chess/score.ts
/** Engine score from White's point of view: centipawns or mate in n (negative: Black mates). */
export const Score = z.union([z.object({ cp: z.number().int() }).strict(), z.object({ mate: z.number().int() }).strict()]);
export type Score = z.infer<typeof Score>;
```

```ts
// packages/domain/src/train/win-chance.ts
/** Lichess win chance 0..100 for `side`; cp clamped to ±1000, mate counted as ±1000 toward the mating side. */
export function winChance(score: Score, side: Side): number;
```

```ts
// packages/domain/src/train/train-thresholds.ts  (win-chance points, 0..100)
export const RECENT_GAMES = 100;
export const DECIDED_LOW = 10;
export const DECIDED_HIGH = 90;
export const BLUNDER_MIN_DROP = 15;
export const MISSED_CHANCE_MIN_GAIN = 15;
export const MISSED_CHANCE_MIN_DROP = 10;
export const ORDINARY_MAX_LOSS = 5;
export const ORDINARY_MIN_PLY = 16;
export const ORDINARY_SPACING = 10;
export const ORDINARY_PER_GAME = 2;
export const BEST_MOVE_MAX_LOSS = 1;
export const GOOD_MOVE_MAX_LOSS = 5;
export const INACCURACY_MAX_LOSS = 10;
export const ONLY_MOVE_MIN_GAP = 10;
export const FORCING_LINE_MAX_MOVES = 3;
export const SESSION_SIZE = 10;
export const SESSION_MIX: Readonly<Record<TrainPuzzleKind, number>> = { blunder: 3, 'missed-chance': 2, ordinary: 3, opening: 2 };
```

```ts
// packages/domain/src/train/train-puzzle-kind.ts
export const TrainPuzzleKind = z.enum(['blunder', 'missed-chance', 'ordinary', 'opening']);
export type TrainPuzzleKind = z.infer<typeof TrainPuzzleKind>;
```

```ts
// packages/domain/src/train/train-grade.ts
export const TrainGrade = z.enum(['best', 'good', 'inaccuracy', 'mistake']);
export type TrainGrade = z.infer<typeof TrainGrade>;
export function isSolved(grade: TrainGrade): boolean;
```

```ts
// packages/domain/src/train/train-line.ts
/** Solution of an engine position: my move, then (reply, my move) pairs; one best score per move of mine. Also the `POST /api/train/lines` body. */
export const TrainLine = z
  .object({ epd: Epd, moves: z.array(Uci).min(1).max(5), scores: z.array(Score).min(1).max(3) })
  .refine(/* odd number of moves, scores.length === (moves.length + 1) / 2 */);
export type TrainLine = z.infer<typeof TrainLine>;
```

```ts
// packages/domain/src/train/train-work.ts
export const TrainWork = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('position'), epd: Epd }),
  z.object({ kind: z.literal('line'), epd: Epd, maxMoves: z.number().int().min(1).max(3) }),
]);
export type TrainWork = z.infer<typeof TrainWork>;
```

```ts
// packages/domain/src/train/train-overview.ts
export const TrainOverview = z.object({
  totalGames: z.number().int().min(0),
  analysedGames: z.number().int().min(0),
  duePuzzles: z.number().int().min(0),
  streak: z.number().int().min(0),
  work: z.array(TrainWork),
});
export type TrainOverview = z.infer<typeof TrainOverview>;
```

```ts
// packages/domain/src/train/train-puzzle-game.ts
export const TrainPuzzleGame = z.object({
  id: z.string(), source: GameSourceName, url: z.string(), playedAt: z.iso.datetime(), timeClass: z.string(),
  opponentName: z.string(), opponentRating: z.number().int().optional(),
});
export type TrainPuzzleGame = z.infer<typeof TrainPuzzleGame>;
```

```ts
// packages/domain/src/train/scored-move.ts
export const ScoredMove = z.object({ uci: Uci, score: Score });
export type ScoredMove = z.infer<typeof ScoredMove>;
```

```ts
// packages/domain/src/train/train-puzzle.ts
export const TrainPuzzle = z.object({
  id: Epd,
  kind: TrainPuzzleKind,
  game: TrainPuzzleGame,
  mySide: Side,
  /** game moves from the start to the position */
  line: z.array(Uci),
  playedUci: Uci,
  playedSan: San,
  solution: z.array(Uci).min(1).max(5),
  /** best score (White's view) at each move of mine in `solution`; empty for opening positions */
  bestScores: z.array(Score),
  /** opening positions: every accepted repertoire move */
  repertoireUcis: z.array(Uci),
  /** moves from the position whose resulting position is scored */
  knownMoves: z.array(ScoredMove),
});
export type TrainPuzzle = z.infer<typeof TrainPuzzle>;
```

```ts
// packages/domain/src/train/train-session.ts
export const TrainSession = z.object({ streak: z.number().int().min(0), puzzles: z.array(TrainPuzzle) });
export type TrainSession = z.infer<typeof TrainSession>;
```

```ts
// packages/domain/src/train/train-answer.ts
export const TrainAnswer = z.object({ puzzleId: Epd, grade: TrainGrade });
export type TrainAnswer = z.infer<typeof TrainAnswer>;
```

```ts
// packages/domain/src/train/train-answer-result.ts
export const TrainAnswerResult = z.object({ streak: z.number().int().min(0), dueAt: z.iso.datetime() });
export type TrainAnswerResult = z.infer<typeof TrainAnswerResult>;
```

```ts
// packages/domain/src/explorer/evaluation.ts  (changed: `train` source)
export const Evaluation = z.object({
  cp: z.number().int().optional(), mate: z.number().int().optional(), depth: z.number().int().min(0), bestUci: Uci.optional(),
  source: z.enum(['cloud', 'local', 'browser', 'train']),
});
export type Evaluation = z.infer<typeof Evaluation>;
```

```ts
// apps/server/src/domain/explorer/evaluation-precedence.ts
/** Whether `incoming` is stored over `current`: a `train` one never replaces another source, any other source replaces a `train` one, else the deeper wins. */
export function replacesEvaluation(incoming: Evaluation, current: Evaluation | undefined): boolean;
```

```ts
// apps/server/src/domain/services/evaluation-recorder.ts  (changed: takes the source, reads every source from the repository)
export type RecordedSource = Extract<Evaluation['source'], 'browser' | 'train'>;
export interface EvaluationRecorder {
  record(epd: Epd, evaluation: Omit<Evaluation, 'source'>, source: RecordedSource): Promise<Result<Evaluation, IllegalPosition | IllegalMove>>;
}
export function createEvaluationRecorder(evaluations: EvaluationRepository): EvaluationRecorder;
```

```ts
// apps/server/src/domain/practice/srs-card.ts  (changed: the schedule without its key, shared with train cards)
export const SrsSchedule = z.object({ state, stability, difficulty, dueAt, lastReviewAt, reps, lapses, learningSteps, scheduledDays });
export type SrsSchedule = z.infer<typeof SrsSchedule>;
export const SrsCard = SrsSchedule.extend({ moveId: RepertoireMoveId });
export function newSrsSchedule(now: Date): SrsSchedule;
export function reviewSrsCard<T extends SrsSchedule>(card: T, grade: SrsGrade, now: Date): T;
```

```ts
// apps/server/src/domain/train/train-card.ts
export const TrainCard = SrsSchedule.extend({ epd: Epd });
export type TrainCard = z.infer<typeof TrainCard>;
export function newTrainCard(epd: Epd, now: Date): TrainCard;
/** FSRS Good when solved, Again otherwise. */
export function answerTrainCard(card: TrainCard, grade: TrainGrade, now: Date): TrainCard;
```

```ts
// apps/server/src/domain/train/train-answer-log.ts
export const TrainAnswerLog = z.object({ epd: Epd, grade: TrainGrade, answeredAt: z.iso.datetime() });
export type TrainAnswerLog = z.infer<typeof TrainAnswerLog>;
/** Consecutive solved answers ending with the newest. */
export function trainStreak(newestFirst: readonly TrainAnswerLog[]): number;
```

```ts
// apps/server/src/domain/pgn/pgn-evals.ts
/** `%eval` of each main-line move (index = ply after which it holds, 1-based like positions), undefined where absent. */
export function pgnEvals(pgn: string): ReadonlyMap<number, Score>;
```

```ts
// apps/server/src/domain/train/position-scores.ts
/** Score of every position of a game, index 0 = start: stored evaluation, else `%eval`, else the rules for a finished position. */
export function positionScores(plies: readonly PlayedMove[], annotations: ReadonlyMap<number, Score>, evaluations: ReadonlyMap<Epd, Evaluation>): (Score | undefined)[];
export function terminalScore(epd: Epd): Score | undefined;
```

```ts
// apps/server/src/domain/train/train-candidate.ts
export const TrainCandidate = z.object({ epd: Epd, kind: TrainPuzzleKind, gameId: GameId, ply: z.number().int().min(0) });
export type TrainCandidate = z.infer<typeof TrainCandidate>;
/** Blunders, missed chances and picked ordinary positions of my moves, by the thresholds of `train-thresholds.ts`. */
export function engineCandidates(game: Game, plies: readonly PlayedMove[], scores: readonly (Score | undefined)[]): TrainCandidate[];
/** The game's opening deviation (review kind `mistake`), if any. */
export function openingCandidate(game: Game, plies: readonly PlayedMove[]): TrainCandidate | undefined;
```

```ts
// apps/server/src/domain/train/train-catalog.ts
export interface TrainPosition {
  readonly candidate: TrainCandidate;
  readonly game: Game;
  readonly plies: readonly PlayedMove[];
  readonly line?: TrainLine | undefined;
  readonly repertoireUcis: readonly Uci[];
}
export interface TrainCatalogInput {
  /** recent games of my usernames, newest first */
  readonly games: readonly Game[];
  readonly evaluations: ReadonlyMap<Epd, Evaluation>;
  readonly lines: ReadonlyMap<Epd, TrainLine>;
  /** enabled own moves of the repertoires of the games' opening reviews */
  readonly repertoireMoves: readonly RepertoireMove[];
}
export interface TrainCatalog {
  readonly totalGames: number;
  readonly analysedGames: number;
  readonly work: readonly TrainWork[];
  /** trainable positions, one per EPD */
  readonly positions: readonly TrainPosition[];
}
export function buildTrainCatalog(input: TrainCatalogInput): TrainCatalog;
```

```ts
// apps/server/src/domain/train/train-session-plan.ts
/** Due positions by SESSION_MIX (answered first by due time, then new by newest game), short kinds filled, shuffled. */
export function planTrainSession(positions: readonly TrainPosition[], cards: ReadonlyMap<Epd, TrainCard>, now: Date, random: RandomSource): TrainPosition[];
export function isTrainDue(card: TrainCard | undefined, now: Date): boolean;
```

```ts
// apps/server/src/domain/services/train-catalog-loader.ts
export interface TrainCatalogLoader {
  /** Loads the recent games of my usernames, their scores, lines and repertoire moves into a catalog. */
  load(): Promise<TrainCatalog>;
}
```

```ts
// apps/server/src/domain/services/train-overview-reader.ts
export interface TrainOverviewReader {
  read(): Promise<TrainOverview>;
}
```

```ts
// apps/server/src/domain/services/train-session-starter.ts
export interface TrainSessionStarter {
  start(): Promise<TrainSession>;
}
```

```ts
// apps/server/src/domain/services/train-line-recorder.ts
export interface TrainLineRecorder {
  /** Stores the line for the normalised position, moves in standard UCI, replacing any earlier one. */
  record(line: TrainLine): Promise<Result<void, IllegalPosition | IllegalMove>>;
}
```

```ts
// apps/server/src/domain/services/train-answerer.ts
export interface TrainAnswerer {
  answer(answer: TrainAnswer): Promise<Result<TrainAnswerResult, IllegalPosition>>;
}
```

```ts
// apps/server/src/infrastructure/repositories/sqlite-evaluation-repository.ts  (changed)
export interface EvaluationRepository {
  find(epd: Epd): Promise<Evaluation | undefined>;
  findMany(epds: readonly Epd[]): Promise<ReadonlyMap<Epd, Evaluation>>;
  save(epd: Epd, evaluation: Evaluation): Promise<void>;
}
```

```ts
// apps/server/src/infrastructure/repositories/sqlite-train-line-repository.ts
export interface TrainLineRepository {
  findMany(epds: readonly Epd[]): Promise<ReadonlyMap<Epd, TrainLine>>;
  save(line: TrainLine): Promise<void>;
}
```

```ts
// apps/server/src/infrastructure/repositories/sqlite-train-card-repository.ts
export interface TrainCardRepository {
  list(): Promise<TrainCard[]>;
  find(epd: Epd): Promise<TrainCard | undefined>;
  save(card: TrainCard): Promise<void>;
}
```

```ts
// apps/server/src/infrastructure/repositories/sqlite-train-answer-log-repository.ts
export interface TrainAnswerLogRepository {
  insert(log: TrainAnswerLog): Promise<void>;
  /** newest first */
  list(): Promise<TrainAnswerLog[]>;
}
```

```ts
// apps/web/src/adapters/stockfish-engine.ts  (changed)
export interface EngineLine extends EngineScore {
  readonly pv: readonly string[];
}
export interface EngineEvaluation extends EngineScore {
  readonly depth: number;
  readonly bestUci?: string;
  readonly pv?: string[];
  /** every line of a multi-PV search, best first */
  readonly lines?: readonly EngineLine[];
  readonly done: boolean;
}
export interface AnalysisRequest {
  readonly epd: string;
  readonly depth: number;
  /** default 1 */
  readonly multiPv?: number;
  /** a background search never interrupts another search and is interrupted by any non-background one */
  readonly background?: boolean;
  readonly onUpdate: (evaluation: EngineEvaluation) => void;
}
```

```ts
// apps/web/src/lib/uci-info.ts  (changed: accepts every multipv line)
export interface EngineInfo extends EngineScore {
  readonly depth: number;
  readonly multipv: number;
  readonly pv: string[];
}
```

```ts
// apps/web/src/lib/train-grade.ts
export interface MoveToGrade {
  readonly kind: TrainPuzzleKind;
  readonly side: Side;
  readonly uci: string;
  readonly solutionUci: string;
  readonly repertoireUcis: readonly string[];
  readonly bestScore?: Score | undefined;
  readonly moveScore?: Score | undefined;
}
/** Undefined when the move needs a score it does not have yet. */
export function gradeTrainMove(move: MoveToGrade): TrainGrade | undefined;
/** Grade sent for a position: the failing step's grade, else `good` if any step was good, else `best`. */
export function positionGrade(stepGrades: readonly TrainGrade[]): TrainGrade;
```

```ts
// apps/web/src/lib/train-line.ts
export const SCREEN_DEPTH = 12;
export const LINE_DEPTH = 16;
export const CHECK_DEPTH = 12;
export interface LineDraft {
  readonly epd: string;
  readonly maxMoves: number;
  readonly moves: readonly string[];
  readonly scores: readonly Score[];
}
/** Position to search next for the draft. */
export function lineSearchEpd(draft: LineDraft): string;
/** Adds a search (multi-PV, best first) of `lineSearchEpd(draft)`; `done` once the line is complete. */
export function extendLine(draft: LineDraft, lines: readonly EngineLine[]): { readonly draft: LineDraft; readonly done: boolean };
```

```ts
// apps/web/src/lib/train-reducer.ts
export type TrainPhase = 'context' | 'awaiting' | 'checking' | 'replying' | 'finished';
export interface TrainState {
  readonly index: number;
  readonly phase: TrainPhase;
  readonly step: number;
  readonly moves: readonly string[];
  readonly stepGrades: readonly TrainGrade[];
  readonly solved: number;
}
export type TrainEvent =
  | { readonly type: 'contextShown' }
  | { readonly type: 'moved'; readonly uci: string; readonly grade: TrainGrade | undefined }
  | { readonly type: 'checked'; readonly grade: TrainGrade }
  | { readonly type: 'uncheckable' }
  | { readonly type: 'replied' }
  | { readonly type: 'next' };
export function trainReducer(puzzles: readonly TrainPuzzle[]): (state: TrainState, event: TrainEvent) => TrainState;
```

```ts
// apps/web/src/lib/train-copy.ts
export function analysisProgress(overview: TrainOverview): string;
export function gradeLabel(grade: TrainGrade): string;
export function bestMoveLabel(puzzle: TrainPuzzle): string;
export function playedInGame(puzzle: TrainPuzzle, now: Date): string;
```

```ts
// apps/web/src/lib/puzzle-start.ts
/** Position one ply before the puzzle, the opponent's last move and the puzzle position. */
export function puzzleStart(puzzle: TrainPuzzle): { readonly contextEpd: Epd; readonly lastMove: string | undefined; readonly epd: Epd };
```

```ts
// apps/web/src/hooks/use-train-analysis.ts
/** Works through the train overview's `work` with background searches while mounted (in the app shell). */
export function useTrainAnalysis(): void;
```

## Call Stack

Overview (also feeds the browser analysis):

```
GET /api/train/overview → trainRouter
  → TrainOverviewReader.read()
    → TrainCatalogLoader.load()
      → SettingsRepository.get(); GameRepository.list() → filter isMyGame → take RECENT_GAMES
      → pliesOf(game.pgn) per game
      → EvaluationRepository.findMany(every position epd)
      → TrainLineRepository.findMany(every position epd)
      → RepertoireMoveRepository.listByRepertoire(review.repertoireId) per reviewed repertoire
      → buildTrainCatalog({ games, evaluations, lines, repertoireMoves })
          → pgnEvals(game.pgn) → positionScores(plies, annotations, evaluations) per game
          → engineCandidates(game, plies, scores) + openingCandidate(game, plies)
          → analysed = all scored ∧ every engine candidate has a line; work = first unanalysed game
          → positions deduped by EPD (opening > missed-chance > blunder > ordinary, newest game)
    → TrainCardRepository.list(); duePuzzles = positions.filter(isTrainDue)
    → TrainAnswerLogRepository.list() → trainStreak
  ← 200 TrainOverview
```

Browser analysis (mounted in `AppLayout`):

```
useTrainAnalysis()
  → useTrainOverview() (queries/train.ts → api/train.ts getTrainOverview)
  → for each work item, sequentially:
      position: stockfishEngine().analyse({ epd, depth: SCREEN_DEPTH, background: true })
                → done ∧ depth ≥ SCREEN_DEPTH ? useRecordEvaluation().mutateAsync({ epd, depth, score, bestUci, source: 'train' })
                                                 → POST /api/positions/evaluation { …, source: "train" }
                                               : search again (interrupted)
      line:     draft = { epd, maxMoves, moves: [], scores: [] }
                loop: analyse({ epd: lineSearchEpd(draft), depth: LINE_DEPTH, multiPv: 2, background: true })
                      → extendLine(draft, evaluation.lines) until done
                → useRecordTrainLine().mutateAsync(draft) → POST /api/train/lines
  → invalidate trainKeys.overview() → next work
  → on a failed POST: stop, invalidate after 30 s
```

Record a browser or train evaluation:

```
POST /api/positions/evaluation { epd, cp|mate, depth, bestUci?, source? = "browser" } → positionsRouter
  → EvaluationRecorder.record(epd, evaluation, source)
    → toEpd | IllegalPosition; toStandardUci(bestUci) | IllegalMove
    → EvaluationRepository.find(position)            (every source)
    → replacesEvaluation({ ...evaluation, source }, current) ? EvaluationRepository.save : keep current
  ← 200 evaluation now cached | 400 { error }
```

Repertoire features never see a train score (builder, autofill, coverage, overview, `GET /api/positions/evaluation`):

```
Evaluator.evaluate(epd, { cacheOnly? })
  → EvaluationRepository.find(epd); stored?.source === 'train' → treated as undefined
  → cacheOnly ? undefined : computeOnce(epd) → cloud ?? local → saveIfDeeper (replacesEvaluation) → replaces the train row
Evaluator.prefetch(epds) → drain: stored ∧ source ≠ 'train' ? skip : computeOnce(epd)
askCloud children → saveIfDeeper (replacesEvaluation)
```

Record a line:

```
POST /api/train/lines { epd, moves, scores } → validator('json', TrainLine)
  → TrainLineRecorder.record(line)
    → toEpd(epd) | IllegalPosition; playLine(moves, epd) | IllegalMove
    → TrainLineRepository.save({ ...line, epd: normalised, moves: standard UCI })
  ← 204 | 400 { error }
```

Start a session:

```
POST /api/train/sessions → TrainSessionStarter.start()
  → TrainCatalogLoader.load() → catalog.positions
  → TrainCardRepository.list() → planTrainSession(positions, cards, clock.now(), random)
  → EvaluationRepository.findMany(epd after each legal move of each planned position)
      ?? the played move's %eval (pgnEvals) ?? terminalScore(epd after) → knownMoves
  → toTrainPuzzle(position, knownMoves) per position; TrainAnswerLogRepository.list() → trainStreak
  ← 200 TrainSession
```

Play and answer a position (browser):

```
TrainScreen → useStartTrainSession().mutate() → TrainPuzzleView({ puzzle, onAnswered })
  → puzzleStart(puzzle) → Chessboard at contextEpd, then lastMove animated → dispatch contextShown
  → onMove(uci) → gradeTrainMove({ ..., moveScore: knownMoves | solution }) 
      undefined → useStockfish(epd after uci, { depth: CHECK_DEPTH }) → checked | uncheckable (take back)
  → Best solution move with steps left → animate solution reply → replied → awaiting
  → finished → TrainFeedback (gradeLabel, bestMoveLabel, playedInGame, game link)
      → useAnswerTrainPuzzle().mutate({ puzzleId, grade: positionGrade(stepGrades) })
         → POST /api/train/answers → TrainAnswerer.answer()
             → toEpd | IllegalPosition → TrainCardRepository.find ?? newTrainCard
             → answerTrainCard(card, grade, now) → save; TrainAnswerLogRepository.insert; list → trainStreak
         ← 200 { streak, dueAt }
```

## Test Plan

### 1. Through the entry point

Recent games and progress (`apps/server/src/application/http/train.test.ts`)
- `should report nothing to train without a configured username` — overview all zeros, empty work.
- `should count only the 100 most recent games of my usernames` — 101 own games + 1 foreign: `totalGames: 100`, oldest game's positions never in work.
- `should report a game as analysed once its positions are scored and its lines stored` — `analysedGames` 1 of 2.
- (web, `apps/web/src/screens/train-screen.test.tsx`) `should show the analysis progress and the positions ready`.
- (web) `should show when every recent game is analysed`.
- (web) `should point to my games when there are no games to train on`.

Analysis work (`train.test.ts`)
- `should list the unscored positions of the newest unanalysed game` — whole `work` array, game order.
- `should skip positions scored by a pgn annotation or by the rules` — `%eval` and a final checkmate need no work.
- `should list the missing lines once every position is scored` — blunder `maxMoves: 3`, ordinary `maxMoves: 1`.
- `should list no work once every recent game is analysed`.

Recording a line (`train.test.ts`)
- `should record a line` — `204`, then the overview counts the game as analysed.
- `should replace the line of a position` — the session's solution is the newer line.
- `should fail to record a line with an illegal move` — `400 { error: "Illegal move" }`, nothing stored.
- `should fail to record a line whose scores do not match its moves` — `400`.

Background analysis in the browser (`train-screen.test.tsx`, fake worker)
- `should analyse the unscored positions and store their evaluations` — `go depth 12` per position, `POST /api/positions/evaluation` bodies, overview reloaded.
- `should compute and store a forcing line` — multi-PV search at depth 16, `POST /api/train/lines` body with the only-move continuation.
- `should search an interrupted position again` — a foreground search pre-empts; the position is searched again and stored once.
- `should not analyse without the engine` — no worker: no search, no evaluation request.
- `should retry thirty seconds after a failed store` — `500` on the evaluation route; no search until fake time +30 s.

Train scores kept apart from the repertoire's evaluations (`apps/server/src/application/http/positions.test.ts`, then `train.test.ts`, then web)
- `should record a train evaluation of an unevaluated position` — `POST` with `source: "train"` depth 12: `200` with `source: "train"`, stored as such.
- `should keep a cloud evaluation over a train one` — cached cloud depth 8, `POST` train depth 20: `200` with the cloud evaluation, store unchanged.
- `should replace a train evaluation with a browser one` — cached train depth 20, `POST` browser depth 16: stored and returned `source: "browser"`.
- `should ask the cloud for a position with only a train evaluation` — cached train depth 12, `GET /api/positions/evaluation`: `evaluation: null`, pending; once the fake cloud answered, the depth-40 cloud evaluation is stored and returned.
- `should fail to record an evaluation with an unknown source` — `source: "engine"`: `400` (unmigrated database).
- (`train.test.ts`) `should count a position scored by a train evaluation` — seeded `train` evaluations: the game is analysed and its blunder is in the session.
- (web, `train-screen.test.tsx`) `should analyse the unscored positions and store their evaluations` now asserts `source: "train"` in every `POST /api/positions/evaluation` body.

Session selection (`train.test.ts`)
- `should start a session mixing the kinds of due positions` — 5 due per kind → 3/2/3/2.
- `should fill a short kind with other due positions` — no missed chance → still 10.
- `should start an empty session when nothing is due`.
- `should put a failed position ahead of new ones`.
- `should keep one position per board position` — same deviation in two games → one opening position, newest game.

Session content (`train.test.ts`)
- `should describe a blunder with its game, solution and known moves` — whole `TrainPuzzle`.
- `should describe an opening deviation with my repertoire moves`.
- `should skip an opening deviation whose repertoire move is gone`.

Answering (`train.test.ts`)
- `should schedule a solved position three days later` — card due `2026-12-04T12:00:00.000Z`, response `{ streak: 1, dueAt }`.
- `should schedule a failed position for the next day`.
- `should report the streak of consecutive solved answers` — good, mistake, best, good → 2.
- `should fail to answer with an unknown grade` — `400` (unmigrated database).

Playing a position (`train-screen.test.tsx`)
- `should start from the opponent's last move and ask for a good move` — "Find a good move", "Position 1 of 3", board at the puzzle position after the context move.
- `should grade the solution move best and send the answer` — "Best", `POST /api/train/answers { puzzleId, grade: "best" }`.
- `should grade a known alternative good` — from `knownMoves`, no engine search.
- `should check an unknown move with the engine` — "Checking your move…", `go depth 12`, then "Inaccuracy".
- `should take back an unknown move without the engine` — "This move can't be checked here, try another one".
- `should grade a wrong opening move as a mistake and show my repertoire move`.

Forcing lines (`train-screen.test.tsx`)
- `should play the reply and ask the next move of a forcing line`.
- `should fail a forcing line at the first wrong move` — answer sent with that step's grade.
- `should end a forcing line solved on an accepted alternative move`.

Feedback and session flow (`train-screen.test.tsx`)
- `should show the best move and the game after a position` — "Best move: Nf3", "In the game you played …", link "Open the game on Lichess".
- `should update the streak after each answer`.
- `should summarise the session and train again` — "Solved 2 of 3", "Train again" starts a new session.
- `should show an error if the session fails to start`.

Navigation (`apps/web/src/app.test.tsx`)
- `should open train from the top bar` — `/train`, link active, breadcrumb "Home › Train".

### 2. Real adapters

SQLite evaluation repository (`sqlite-evaluation-repository.test.ts`)
- `should find the evaluations of many positions at once` — more positions than one query chunk; missing ones absent.

SQLite train repositories (`sqlite-train-line-repository.test.ts`, `sqlite-train-card-repository.test.ts`)
- `should read back a stored line with its scores` — cp and mate scores round-trip.
- `should read back a card without a last review`.

Lichess game source (`lichess-game-source.test.ts`)
- `should request games with the pgn, without openings or clocks, with evals` — the existing request-shape test, now `evals=true`.

Stockfish engine (`apps/web/src/adapters/stockfish-engine.test.ts`)
- `should not interrupt a search with a background one`.
- `should interrupt a background search for a foreground one` — background request gets a final partial update, re-queued work starts when idle.
- `should report every line of a multi-line search` — `setoption name MultiPV value 2`, `lines` best first.

### 3. Below the entry point

- `packages/domain/src/train/win-chance.test.ts` (supports win chance in every selection behaviour): `should give an even position fifty`, `should mirror the chance for black`, `should clamp large scores`, `should count a mate as a thousand centipawns`.
- `apps/server/src/domain/explorer/evaluation-precedence.test.ts` (supports train scores kept apart): `should let a deeper evaluation replace a shallower one`, `should keep a deeper evaluation of the same kind`, `should never let a train evaluation replace another source`, `should let any other source replace a train evaluation`, `should let a deeper train evaluation replace a train one`, `should store anything when nothing is cached`.
- `apps/server/src/domain/services/evaluator.test.ts` (behaviour tests, existing file; supports train scores kept apart): `should prefetch a position with only a train evaluation`, `should replace a train evaluation with a shallower cloud child`, `should answer nothing from the cache for a position with only a train evaluation`.
- `packages/domain/src/train/train-line.test.ts` (value object; supports recording a line): `should accept a line ending on my move with a score per move of mine`, `should reject an even number of moves`, `should reject scores that do not match`, `should reject more than five moves`.
- `apps/server/src/domain/pgn/pgn-evals.test.ts` (supports analysis work): `should read centipawn and mate annotations`, `should leave unannotated moves unscored`.
- `apps/server/src/domain/train/train-candidate.test.ts` (supports session selection; the thresholds are too many to cover from the route): `should detect a blunder`, `should ignore a small drop`, `should detect a missed chance rather than a blunder`, `should ignore a decided position`, `should keep a drop out of the decided range`, `should pick two spaced ordinary positions`, `should skip a recapture`, `should skip a position with a single legal move`, `should skip ordinary positions before ply sixteen`, `should find the opening deviation of a reviewed game`.
- `apps/web/src/lib/train-grade.test.ts` (supports playing a position): `should grade the solution move best`, `should grade a loss under one best`, `should grade a loss under five good`, `should grade a loss under ten an inaccuracy`, `should grade a larger loss a mistake`, `should grade from black's side`, `should grade opening moves by the repertoire`, `should need a score for an unknown move`, `should grade a position by its failing step`.
- `apps/web/src/lib/train-line.test.ts` (supports forcing lines in analysis): `should take the best move first`, `should continue with the reply while the next move is the only good one`, `should stop when a second move is close`, `should stop at the maximum moves`, `should stop when the principal variation has no reply`.
- `apps/web/src/lib/uci-info.test.ts` (supports multi-line search): `should parse a second principal variation`.
- `apps/web/src/lib/train-reducer.test.ts` (supports playing a position): `should wait for the context move`, `should move to checking for an unknown move`, `should reply after a best solution move with steps left`, `should finish on a failed step`, `should count solved positions`.
- `apps/web/src/lib/train-copy.test.ts` (supports progress and feedback): `should describe analysis progress`, `should describe a finished analysis`, `should describe the game a move was played in`, `should label the repertoire move for opening positions`.
- `apps/web/src/lib/puzzle-start.test.ts` (supports position presentation): `should start one ply before the position`.

### 4. End to end

- `smoke-tests/specs/train.spec.ts` `should train a position from my synced games` — set `hero-…` usernames, import `1.e4 e5 2.Nf3 Nc6 3.Bc4`, sync, open Train from the top bar, wait for "All 6 recent games analysed" (real Stockfish), start training, play the first position's `solution[0]` read from the session response, see "Best", the game line and the link, and the answer request sent.
