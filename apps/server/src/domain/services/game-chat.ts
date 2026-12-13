import { Result } from 'better-result';
import { epdToFen, type Epd } from '@chessbook/domain/chess/epd';
import { playUci, sideToMove, type PlayedMove } from '@chessbook/domain/chess/position';
import type { GameAnalysisResult } from '@chessbook/domain/games/game-analysis-result';
import type { ChatMessage } from '@chessbook/domain/games/chat-message';
import type { EngineAnalysis, EngineLine } from '../analysis/engine-analysis';
import { mistakeFacts } from '../analysis/mistake-facts';
import { round1 } from '@chessbook/domain/games/round1';
import { winPercent } from '../analysis/win-percent';
import { askCoach } from '../coach/ask-coach';
import { coachUnavailable, type CoachFailure, type CoachUnavailable } from '../coach/errors';
import { moveNumberLabel } from '@chessbook/domain/chess/move-number';
import { chatPrompt, moveFactsText, positionFactsText, type ChatLastMove } from '../coach/prompts';
import { timeUsageFacts, type TimedMove } from '../coach/time-usage';
import { GameNotFound } from '../games/errors';
import type { Game } from '../games/game';
import type { GameId } from '../games/game-id';
import { mainLineOf, positionAfter, type MainLine } from '../games/game-plies';
import type { GameCoachService } from './game-coach';
import { moveClock } from '../analysis/move-clock';
import { clockControlOf, pgnClocks } from '../pgn/pgn-clocks';
import type { CoachAnswer, CoachModel } from '../../infrastructure/repositories/claude-cli-coach-model';
import type { GameChatRepository } from '../../infrastructure/repositories/sqlite-game-chat-repository';
import type { AnalysisEngine } from '../../infrastructure/repositories/uci-analysis-engine';
import type { GameAnalysisRepository } from '../../infrastructure/repositories/sqlite-game-analysis-repository';
import type { GameRepository } from '../../infrastructure/repositories/sqlite-game-repository';
import type { Clock } from '../../infrastructure/shared/clock';

/** Lines searched for the facts of a chat question. */
const CHAT_MULTI_PV = 3;

export interface GameChatDeps {
  readonly games: GameRepository;
  readonly analyses: GameAnalysisRepository;
  readonly chats: GameChatRepository;
  readonly model: CoachModel;
  readonly coach: GameCoachService;
  readonly engine: AnalysisEngine;
  readonly depth: number;
  readonly clock: Clock;
}

export interface GameChat {
  messages(gameId: GameId): Promise<Result<ChatMessage[], GameNotFound>>;
  /** Asks the coach about the position after `ply` plies, continuing the game's conversation. */
  ask(
    gameId: GameId,
    question: { readonly question: string; readonly ply: number },
  ): Promise<Result<{ readonly answer: string }, GameNotFound | CoachUnavailable | CoachFailure>>;
}

export function createGameChat(deps: GameChatDeps): GameChat {
  /** The engine's lines in `epd`; none when the engine fails, so the coach answers without them. */
  const search = async (epd: Epd): Promise<EngineAnalysis | undefined> => {
    const analysis = await deps.engine
      .analyse(epdToFen(epd), { depth: deps.depth, multiPv: CHAT_MULTI_PV })
      .catch(() => undefined);
    return analysis && analysis.lines.length > 0 ? analysis : undefined;
  };

  const findGame = async (gameId: GameId): Promise<Result<Game, GameNotFound>> => {
    const game = await deps.games.findById(gameId);
    return game ? Result.ok(game) : Result.err(new GameNotFound({ gameId, message: `Game ${gameId} not found` }));
  };

  const ensureAvailable = async (): Promise<Result<void, CoachUnavailable>> => {
    const availability = await deps.coach.availability();
    return availability === 'available' ? Result.ok(undefined) : Result.err(coachUnavailable(availability));
  };

  /** The engine's verdict on the move played to reach the position: the analysis's when flagged, else a search. */
  const lastMoveOf = async (
    plies: readonly PlayedMove[],
    ply: number,
    stored: GameAnalysisResult | undefined,
    after: EngineAnalysis | undefined,
  ): Promise<ChatLastMove | undefined> => {
    const played = ply > 0 ? plies[ply - 1] : undefined;
    if (!played) return undefined;
    const epdBefore = positionAfter(plies, ply - 1);
    const flagged = stored?.flagged.find((flag) => flag.ply === ply - 1);
    const facts = flagged ? moveFactsText(flagged) : await searchedMoveFacts(epdBefore, played, after);
    return { label: `${moveNumberLabel(ply - 1, '...')}${played.san}`, epdBefore, facts };
  };

  const searchedMoveFacts = async (epdBefore: Epd, played: PlayedMove, after: EngineAnalysis | undefined) => {
    const before = await search(epdBefore);
    return before && playedMoveFacts(epdBefore, played, before, after);
  };

  /** The prompt about the position after `asked` plies (at most the whole game), and that number of plies. */
  const promptFor = async (game: Game, asked: number, question: string) => {
    const line = mainLineOf(game.pgn);
    const plies = line.plies;
    const ply = Math.min(asked, plies.length);
    const epd = positionAfter(plies, ply);
    const stored = (await deps.analyses.find(game.id))?.result;
    const now = await search(epd);
    const prompt = chatPrompt({
      game: stored ? deps.coach.coachGame(game, stored, line) : { speed: 'unknown', control: undefined },
      epd,
      positionFacts: now && positionFacts(epd, now),
      lastMove: await lastMoveOf(plies, ply, stored, now),
      question,
      timeUsage: timeUsageFacts(myTimedMoves(game, line)),
    });
    return { prompt, ply };
  };

  /** Continues the game's conversation; one the CLI no longer has (cleaned up, moved) fails plainly: start anew. */
  const answerOf = async (gameId: GameId, prompt: string): Promise<Result<CoachAnswer, CoachFailure>> => {
    const session = await deps.chats.session(gameId);
    const continued = await askCoach(deps.model.chat(prompt, session));
    const lost = session !== undefined && continued.isErr() && continued.error._tag === 'CoachFailed';
    return lost ? askCoach(deps.model.chat(prompt)) : continued;
  };

  const remember = async (gameId: GameId, ply: number, question: string, answer: CoachAnswer) => {
    const createdAt = deps.clock.now().toISOString();
    if (answer.sessionId) await deps.chats.saveSession({ gameId, sessionId: answer.sessionId });
    await deps.chats.addMessage({ gameId, role: 'user', ply, text: question, createdAt });
    await deps.chats.addMessage({ gameId, role: 'coach', ply, text: answer.text, createdAt });
  };

  return {
    messages: (gameId) =>
      Result.gen(async function* () {
        yield* await findGame(gameId);
        const messages = await deps.chats.messages(gameId);
        return Result.ok(messages.map(({ role, ply, text, createdAt }) => ({ role, ply, text, createdAt })));
      }),
    ask: (gameId, { question, ply: asked }) =>
      Result.gen(async function* () {
        const game = yield* await findGame(gameId);
        yield* await ensureAvailable();
        const { prompt, ply } = await promptFor(game, asked, question);
        const answer = yield* await answerOf(gameId, prompt);
        await remember(gameId, ply, question, answer);
        return Result.ok({ answer: answer.text });
      }),
  };
}

/** My moves of the main line that have a `%clk` reading. */
function myTimedMoves(game: Game, { plies, headers }: MainLine): TimedMove[] {
  const clocks = pgnClocks(game.pgn);
  const control = clockControlOf(headers.get('TimeControl'));
  return plies.flatMap((played, index) => {
    if ((index % 2 === 0 ? 'white' : 'black') !== game.mySide) return [];
    const { clock, spent } = moveClock(clocks, index, control);
    return clock === undefined ? [] : [{ label: `${moveNumberLabel(index, '...')}${played.san}`, spent, clock }];
  });
}

interface BestMove {
  readonly line: EngineLine;
  readonly uci: string;
  readonly san: string;
}

/** The engine's best move in `epd`, with its line. */
function bestMoveOf(epd: Epd, analysis: EngineAnalysis): BestMove | undefined {
  const line = analysis.lines[0];
  const uci = line?.pv[0];
  const san = uci === undefined ? undefined : playUci(epd, uci)?.san;
  return line && uci && san ? { line, uci, san } : undefined;
}

/** The engine's view of the position: best move, line, alternatives. */
function positionFacts(epd: Epd, analysis: EngineAnalysis): string | undefined {
  const best = bestMoveOf(epd, analysis);
  if (!best) return undefined;
  const facts = mistakeFacts({ side: sideToMove(epd), epd, moveUci: best.uci, before: analysis, after: undefined });
  return positionFactsText({ san: best.san, winPercent: round1(winPercent(best.line.score)) }, facts);
}

/** The engine's verdict on the move played to reach the position. */
function playedMoveFacts(
  epdBefore: Epd,
  played: PlayedMove,
  before: EngineAnalysis,
  after: EngineAnalysis | undefined,
): string | undefined {
  const best = bestMoveOf(epdBefore, before);
  if (!best) return undefined;
  const reply = after?.lines[0];
  const winBefore = round1(winPercent(best.line.score));
  const winAfter = reply ? round1(100 - winPercent(reply.score)) : winBefore;
  const facts = mistakeFacts({
    side: sideToMove(epdBefore),
    epd: epdBefore,
    moveUci: played.uci,
    before,
    after: reply,
  });
  return moveFactsText({ san: played.san, winBefore, winAfter, bestSan: best.san, facts });
}
