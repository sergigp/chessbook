import { Result } from 'better-result';
import type { Epd } from '@chessbook/domain/chess/epd';
import { playLine, playUci, type PlayedMove } from '@chessbook/domain/chess/position';
import type { Evaluation } from '@chessbook/domain/explorer/evaluation';
import { isWithinLineDepth, type LineDepth } from '@chessbook/domain/settings/line-depth';
import type { AutofillWeights } from '@chessbook/domain/repertoire/autofill-weights';
import { GapNotFound, type RepertoireNotFound } from '../repertoire/errors';
import type { Repertoire } from '@chessbook/domain/repertoire/repertoire';
import type { RepertoireDelta } from '@chessbook/domain/repertoire/repertoire-delta';
import type { RepertoireId } from '@chessbook/domain/repertoire/repertoire-id';
import type { ExplorerPosition } from '../explorer/explorer-position';
import type { RatingBand } from '../explorer/rating-band';
import { chooseAutofillMove, MIN_AUTOFILL_GAMES } from '../repertoire/autofill-choice';
import { moveCharacteristics, type MoveCharacteristics } from '../repertoire/move-characteristics';
import { newRepertoireMove } from '../repertoire/new-move';
import { isWinningFor } from '../repertoire/line-end';
import { byFillPriority, type GapCandidate } from '../repertoire/gap-candidate';
import { moveKey, replyProbabilities, type ReplyProbability } from '../repertoire/repertoire-analysis';
import { buildRepertoireGraph, withOrphans } from '../repertoire/repertoire-graph';
import type { Evaluator } from './evaluator';
import type { ExplorerClient } from '../../infrastructure/repositories/lichess-explorer-client';
import type { RepertoireMoveRepository } from '../../infrastructure/repositories/sqlite-repertoire-move-repository';
import type { RepertoireRepository } from '../../infrastructure/repositories/sqlite-repertoire-repository';
import type { Clock } from '../../infrastructure/shared/clock';
import type { IdGenerator } from '../../infrastructure/shared/id-generator';
import type { AnalysedRepertoire, CoverageCalculator, ExplorerLookup } from './coverage-calculator';
import { findRepertoire } from '../repertoire/repertoire-lookup';
import { removeMoves } from '../repertoire/move-removal';
import type { Transactor } from '../../infrastructure/shared/transactor';
import { RepertoireMoveId } from '@chessbook/domain/repertoire/repertoire-move-id';

export interface AutofillRequest {
  readonly weights: AutofillWeights;
  /** fill from this gap (or the ones below it); from every gap otherwise */
  readonly gapEpd?: Epd | undefined;
  /** band explorer network requests allowed in this call */
  readonly maxLookups?: number | undefined;
}

export type AutofillError = RepertoireNotFound | GapNotFound;

export const DEFAULT_MAX_LOOKUPS = 40;

export const MAX_FILLS_PER_REQUEST = 200;

interface Deps {
  readonly repertoires: RepertoireRepository;
  readonly moves: RepertoireMoveRepository;
  /** Removes moves together with their notes. */
  readonly transactor: Transactor;
  readonly coverage: CoverageCalculator;
  readonly explorer: ExplorerClient;
  readonly evaluator: Evaluator;
  readonly ids: IdGenerator;
  readonly clock: Clock;
}

/** What one gap fill works with. */
interface Fill {
  readonly repertoire: Repertoire;
  readonly threshold: number;
  readonly lineDepth: LineDepth;
  readonly band: RatingBand;
  readonly winningThreshold: number;
  readonly weights: AutofillWeights;
  readonly budget: LookupBudget;
}

/**
 * What a gap fill has saved so far. `stored` and `answered` are owned by one fill and grow in place (copying them per
 * saved move made filling a large repertoire quadratic); `added` is threaded through the steps.
 */
interface FillProgress {
  /** `epd|uci` of every stored move */
  readonly stored: Set<string>;
  /** own-turn positions that already have an enabled move */
  readonly answered: Set<Epd>;
  readonly added: number;
}

interface LookupBudget {
  readonly lookup: ExplorerLookup;
  readonly exhausted: () => boolean;
}

/** What filling one position did. */
interface FilledPosition {
  readonly progress: FillProgress;
  /** a move was chosen and saved for the position */
  readonly filled: boolean;
  /** the positions reached by its needed replies */
  readonly next: readonly GapCandidate[];
}

interface FillOutcome {
  readonly added: number;
  readonly remaining: boolean;
  /** positions a move was chosen for */
  readonly fills: number;
  /** a queued position was answered already: the filled line transposed into one in the repertoire */
  readonly transposed: boolean;
}

export interface Autofiller {
  /**
   * Fills breadth-first (PLAN §5.3): one queue by `byFillPriority`, seeded with the gaps (or the one at `gapEpd` /
   * those below it); each position gets the best candidate (`source: 'autofill'`), then its needed replies within the
   * line depth are saved (`mine: false`) and their positions queued. A line also stops at a position whose stored
   * evaluation is winning for the repertoire side. Stops when the queue is empty, the lookup budget runs out or
   * `MAX_FILLS_PER_REQUEST` positions were filled. Network lookups are capped per call; `remaining` tells the client
   * to call again.
   */
  autofill(id: RepertoireId, request: AutofillRequest): Promise<Result<RepertoireDelta, AutofillError>>;
  /** Removes autofilled moves and the moves left unreachable. */
  removeAutofilled(id: RepertoireId): Promise<Result<RepertoireDelta, RepertoireNotFound>>;
}

export function createAutofiller(deps: Deps): Autofiller {
  return {
    autofill: (id, request) =>
      Result.gen(async function* () {
        const repertoire = yield* await findRepertoire(deps.repertoires, id);
        const budget = lookupBudget(deps.explorer, request.maxLookups ?? DEFAULT_MAX_LOOKUPS);
        const analysed = await deps.coverage.analyse(repertoire, budget.lookup);
        const seeds = request.gapEpd ? yield* seedsFor(analysed, request.gapEpd, budget) : analysed.analysis.gaps;
        const fill = startFill(analysed, request.weights, budget);
        const first = await fillQueue(deps, fill, progressOf(analysed), seeds, MAX_FILLS_PER_REQUEST);
        const { added, remaining } =
          first.remaining || !first.transposed ? first : await refill(deps, repertoire, request, budget, first);
        return Result.ok({ added, removed: 0, remaining });
      }),
    removeAutofilled: (id) =>
      Result.gen(async function* () {
        const repertoire = yield* await findRepertoire(deps.repertoires, id);
        const graph = buildRepertoireGraph(repertoire.side, await deps.moves.listByRepertoire(id));
        const autofilled = new Set(graph.moves.filter((move) => move.source === 'autofill').map((move) => move.id));
        const removed = withOrphans(graph, autofilled);
        await deps.transactor.run((scope) => removeMoves(scope, removed));
        return Result.ok({ added: 0, removed: removed.length });
      }),
  };
}

/** The gap at `gapEpd`, else (resuming a capped fill: it is answered now) the gaps below it. */
function seedsFor(
  { analysis }: AnalysedRepertoire,
  gapEpd: Epd,
  budget: LookupBudget,
): Result<readonly GapCandidate[], GapNotFound> {
  const gap = analysis.gaps.find((candidate) => candidate.epd === gapEpd);
  if (gap) return Result.ok([gap]);
  // an analysis cut short by the budget cannot tell whether the position is in the repertoire
  if (!budget.exhausted() && !analysis.positions[gapEpd]) {
    return Result.err(new GapNotFound({ epd: gapEpd, message: `No gap at ${gapEpd}` }));
  }
  return Result.ok(analysis.gaps.filter((candidate) => passesThrough(candidate, gapEpd)));
}

function passesThrough(gap: GapCandidate, epd: Epd): boolean {
  return gap.epd === epd || (playLine(gap.line) ?? []).some((move) => move.epdBefore === epd);
}

/**
 * A filled line can transpose into a stored one by a more frequent move order, which makes positions below it needed
 * that the first analysis did not list: re-analyse once and fill those (the gaps below `gapEpd` when one was given).
 */
async function refill(
  deps: Deps,
  repertoire: Repertoire,
  request: AutofillRequest,
  budget: LookupBudget,
  first: FillOutcome,
): Promise<FillOutcome> {
  const analysed = await deps.coverage.analyse(repertoire, budget.lookup);
  const { gapEpd } = request;
  const gaps = analysed.analysis.gaps;
  const seeds = gapEpd ? gaps.filter((candidate) => passesThrough(candidate, gapEpd)) : gaps;
  const fill = startFill(analysed, request.weights, budget);
  const second = await fillQueue(deps, fill, progressOf(analysed), seeds, MAX_FILLS_PER_REQUEST - first.fills);
  return { ...second, added: first.added + second.added, fills: first.fills + second.fills };
}

async function fillQueue(
  deps: Deps,
  fill: Fill,
  progress: FillProgress,
  seeds: readonly GapCandidate[],
  maxFills: number,
): Promise<FillOutcome> {
  let queue = seeds.toSorted(byFillPriority);
  let current = progress;
  let fills = 0;
  let transposed = false;
  while (queue.length > 0 && !fill.budget.exhausted() && fills < maxFills) {
    const [head, ...rest] = queue;
    if (!head) break;
    transposed ||= current.answered.has(head.epd);
    const result = await fillPosition(deps, fill, current, head);
    current = result.progress;
    fills += result.filled ? 1 : 0;
    queue = [...rest, ...result.next].toSorted(byFillPriority);
  }
  return { added: current.added, remaining: fill.budget.exhausted() || queue.length > 0, fills, transposed };
}

function startFill(analysed: AnalysedRepertoire, weights: AutofillWeights, budget: LookupBudget): Fill {
  const { repertoire, threshold, lineDepth, band, winningThreshold } = analysed;
  return { repertoire, threshold, lineDepth, band, winningThreshold, weights, budget };
}

function progressOf({ moves }: AnalysedRepertoire): FillProgress {
  return {
    stored: new Set(moves.map((move) => moveKey(move.epd, move.uci))),
    answered: new Set(moves.filter((move) => move.mine && !move.disabled).map((move) => move.epd)),
    added: 0,
  };
}

/**
 * Saves the moves leading to the position (e.g. the opponent reply 1…c5) so the filled line is reachable, the best move
 * at it, then the needed replies to that move.
 */
async function fillPosition(
  deps: Deps,
  fill: Fill,
  progress: FillProgress,
  gap: GapCandidate,
): Promise<FilledPosition> {
  const unfilled = { progress, filled: false, next: [] };
  if (progress.answered.has(gap.epd) || !isWithinLineDepth(gap.line.length, fill.lineDepth)) return unfilled;
  const leading = await (playLine(gap.line) ?? []).reduce<Promise<FillProgress>>(
    async (saved, move) => save(deps, fill, await saved, move),
    Promise.resolve(progress),
  );
  const choice = await chooseMove(deps, fill, leading, gap.epd);
  const played = choice && playUci(gap.epd, choice.uci);
  if (!played) return { ...unfilled, progress: leading };
  const saved = await save(deps, fill, leading, played);
  const answered = { ...saved, answered: saved.answered.add(gap.epd) };
  return { filled: true, ...(await fillReplies(deps, fill, answered, gap, played)) };
}

/** Saves the needed opponent replies to `played`; returns the positions left to fill after them. */
async function fillReplies(
  deps: Deps,
  fill: Fill,
  progress: FillProgress,
  gap: GapCandidate,
  played: PlayedMove,
): Promise<Omit<FilledPosition, 'filled'>> {
  const none = { progress, next: [] };
  // a reply is only worth saving when the position it reaches is within the depth
  if (!isWithinLineDepth(gap.line.length + 2, fill.lineDepth)) return none;
  if (await endsLine(deps.evaluator, fill, played.epdAfter)) return none;
  const position = await fill.budget.lookup(played.epdAfter, fill.band);
  if (!position) return none;
  const needed = replyProbabilities(played.epdAfter, position).filter(
    (reply) => gap.incidence * reply.probability >= fill.threshold,
  );
  return needed.reduce<Promise<Omit<FilledPosition, 'filled'>>>(
    async (filled, reply) => fillReply(deps, fill, await filled, gap, played, reply),
    Promise.resolve(none),
  );
}

/** Saves a needed opponent reply and queues the position it reaches. */
async function fillReply(
  deps: Deps,
  fill: Fill,
  { progress, next }: Omit<FilledPosition, 'filled'>,
  gap: GapCandidate,
  played: PlayedMove,
  reply: ReplyProbability,
): Promise<Omit<FilledPosition, 'filled'>> {
  const answer = playUci(played.epdAfter, reply.uci);
  if (!answer) return { progress, next };
  const saved = await save(deps, fill, progress, answer);
  if (await endsLine(deps.evaluator, fill, reply.epdAfter)) return { progress: saved, next };
  const line = [...gap.line, played.uci, reply.uci];
  const reached = { epd: reply.epdAfter, line, incidence: gap.incidence * reply.probability };
  return { progress: saved, next: [...next, reached] };
}

/** The position's stored evaluation is winning for the repertoire side: the line ends there. */
async function endsLine(evaluator: Evaluator, fill: Fill, epd: Epd): Promise<boolean> {
  const evaluation = await evaluator.evaluate(epd, { cacheOnly: true });
  return evaluation !== undefined && isWinningFor(evaluation, fill.repertoire.side, fill.winningThreshold);
}

async function chooseMove(
  deps: Deps,
  fill: Fill,
  progress: FillProgress,
  epd: Epd,
): Promise<MoveCharacteristics | undefined> {
  const band = await fill.budget.lookup(epd, fill.band);
  if (!band) return undefined;
  const masters = await deps.explorer.masters(epd, { cacheOnly: true });
  if (!masters) deps.explorer.prefetch([{ source: 'masters', epd }]);
  const evaluations = await candidateEvaluations(deps.evaluator, epd, band);
  const candidates = moveCharacteristics(epd, band, masters, evaluations).filter(
    (candidate) => !progress.stored.has(moveKey(epd, candidate.uci)),
  );
  return chooseAutofillMove(candidates, fill.weights);
}

async function candidateEvaluations(evaluator: Evaluator, epd: Epd, band: ExplorerPosition) {
  const candidates = moveCharacteristics(epd, band, undefined, { after: new Map() }).filter(
    (candidate) => candidate.games >= MIN_AUTOFILL_GAMES,
  );
  const before = await evaluator.evaluate(epd, { cacheOnly: true });
  const after = new Map<Epd, Evaluation | undefined>(
    await Promise.all(
      candidates.map(
        async (candidate) =>
          [candidate.epdAfter, await evaluator.evaluate(candidate.epdAfter, { cacheOnly: true })] as const,
      ),
    ),
  );
  const unknown = [...(before ? [] : [epd]), ...[...after].filter(([, value]) => !value).map(([key]) => key)];
  if (unknown.length > 0) evaluator.prefetch(unknown);
  return { before, after };
}

async function save(deps: Deps, fill: Fill, progress: FillProgress, played: PlayedMove): Promise<FillProgress> {
  const key = moveKey(played.epdBefore, played.uci);
  if (progress.stored.has(key)) return progress;
  const id = RepertoireMoveId.parse(deps.ids.next());
  await deps.moves.insert([newRepertoireMove(id, fill.repertoire, played, 'autofill', deps.clock.now())]);
  return { ...progress, stored: progress.stored.add(key), added: progress.added + 1 };
}

/**
 * Cache first; at most `max` network requests, after which lookups are unavailable. The count is shared by every
 * lookup of the call, including those the coverage analysis makes through the callback, so it is kept in a closure.
 */
function lookupBudget(explorer: ExplorerClient, max: number): LookupBudget {
  let left = max;
  let exhausted = false;
  return {
    lookup: async (epd, band) => {
      const cached = await explorer.lichess(epd, band, { cacheOnly: true });
      if (cached) return cached;
      if (left <= 0) {
        exhausted = true;
        return undefined;
      }
      left--;
      return explorer.lichess(epd, band);
    },
    exhausted: () => exhausted,
  };
}
