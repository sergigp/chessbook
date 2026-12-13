// Port of tintin's _game_facts, _outcome_facts, _strengths and _time_note (MIT, see prompts.ts).
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import { cleanText } from './clean-text';
import { formatSeconds, timeControlPhrase, timeNote } from './clock-phrases';
import type { CoachGame } from './coach-game';
import { moveNumberLabel } from '@chessbook/domain/chess/move-number';
import { winDrop } from '@chessbook/domain/games/win-drop';
import { worstFirst } from './worst-first';

const GOOD: readonly (MoveClassification | undefined)[] = ['best', 'good'];
const SERIOUS: readonly (MoveClassification | undefined)[] = ['mistake', 'blunder'];
const MAX_FLAGGED = 8;
const MAX_STRENGTHS = 3;

/** Engine-grounded facts about the whole game for the summary prompt (the model only has to write). */
export function gameFacts(game: CoachGame): string {
  const side = game.mySide === 'white' ? 'White' : 'Black';
  const { accuracy } = game.analysis;
  const opponent = game.mySide === 'white' ? 'black' : 'white';
  const opening = cleanText(game.opening ?? 'unknown opening', 120);
  const control = timeControlPhrase(game.control);
  const averageSpent = averageSpentOf(game);
  return [
    `Game: ${cleanText(game.white)} vs ${cleanText(game.black)} (${game.result}); ${opening}; ${control ? `${game.speed}, ${control}` : game.speed} time control.`,
    `Reviewing ${side}. Accuracy: ${accuracy[game.mySide]}% (opponent ${accuracy[opponent]}%).`,
    outcomeFacts(game),
    ...(averageSpent === undefined ? [] : [`You averaged ${formatSeconds(averageSpent)} per move this game.`]),
    ...strengthLines(game),
    ...flaggedLines(game, side, averageSpent),
  ].join('\n');
}

/** How the game ended, from my side. */
export function outcomeFacts(game: CoachGame): string {
  const verdict =
    game.result === '1/2-1/2' ? 'drew' : (game.result === '1-0') === (game.mySide === 'white') ? 'won' : 'lost';
  const lastSan = game.analysis.moves.at(-1)?.san ?? '';
  const termination = cleanText(game.termination, 60);
  const low = termination.toLowerCase();
  const reason = endingReason(verdict, lastSan.endsWith('#'), low);
  const recorded = termination && low !== 'normal' ? ` The PGN records the termination as "${termination}".` : '';
  return `Outcome: you ${verdict} this game (${game.result})${reason ? `, ${reason}.` : '.'}${recorded}`;
}

/** Engine-proven strengths of the whole game, most impressive first (at most 3). */
export function strengths(game: CoachGame): string[] {
  const moves = myMoves(game);
  if (moves.length === 0) return [];
  return [cleanConversion(game, moves), resilientDefence(game, moves), solidOpening(moves), accuracyPraise(game)]
    .filter((strength) => strength !== undefined)
    .slice(0, MAX_STRENGTHS);
}

interface MyMove {
  readonly ply: number;
  readonly moveNumber: number;
  readonly classification?: MoveClassification | undefined;
  /** my win % before the move */
  readonly winBefore: number;
}

function endingReason(verdict: string, mate: boolean, low: string): string | undefined {
  if (mate) return 'by checkmate';
  if (low.includes('abandon')) return verdict === 'won' ? 'by abandonment (the opponent left)' : 'by abandonment';
  if (low.includes('time') || low.includes('forfeit')) return 'on time (a player ran out of clock)';
  if (low.includes('resign')) return 'by resignation';
  if (verdict === 'drew') return drawReason(low);
  return low === 'normal' || low === '' ? 'by resignation' : undefined;
}

function drawReason(low: string): string | undefined {
  if (low.includes('stalemate')) return 'by stalemate';
  if (low.includes('repetition')) return 'by repetition';
  if (low.includes('insufficient')) return 'by insufficient material';
  if (low.includes('agree')) return 'by agreement';
  if (low.includes('50') || low.includes('fifty')) return 'by the fifty-move rule';
  return undefined;
}

function myMoves(game: CoachGame): MyMove[] {
  const { moves, positions } = game.analysis;
  return moves.flatMap((move, ply) => {
    if ((ply % 2 === 0) !== (game.mySide === 'white')) return [];
    const winWhite = positions[ply]?.winWhite ?? 50;
    return [
      {
        ply,
        moveNumber: Math.floor(ply / 2) + 1,
        classification: move.classification,
        winBefore: game.mySide === 'white' ? winWhite : 100 - winWhite,
      },
    ];
  });
}

function hasWon(game: CoachGame): boolean {
  return game.result === (game.mySide === 'white' ? '1-0' : '0-1');
}

function hasLost(game: CoachGame): boolean {
  return game.result === (game.mySide === 'white' ? '0-1' : '1-0');
}

/** Clearly winning, then no serious error until the win. */
function cleanConversion(game: CoachGame, moves: readonly MyMove[]): string | undefined {
  const winning = moves.findIndex((move) => move.winBefore >= 80);
  if (winning < 0) return undefined;
  const after = moves.slice(winning);
  if (after.length < 4 || !hasWon(game) || after.some((move) => SERIOUS.includes(move.classification))) {
    return undefined;
  }
  return `Clean conversion: clearly winning by move ${moves[winning]?.moveNumber}, then made no further mistakes or blunders and brought home the win.`;
}

/** At least four straight moves in a clearly worse position without a serious error, then a fight back or a result. */
function resilientDefence(game: CoachGame, moves: readonly MyMove[]): string | undefined {
  const run = longestDefence(moves);
  const lastOfRun = run.at(-1);
  if (run.length < 4 || !lastOfRun) return undefined;
  const recovered = moves.some((move) => move.ply > lastOfRun.ply && move.winBefore >= 45) || !hasLost(game);
  if (!recovered) return undefined;
  return `Resilient defense: held a clearly worse position for ${run.length} straight moves without a serious error and fought back toward equality.`;
}

/** The longest run of moves in a clearly worse position without a mistake or blunder. */
function longestDefence(moves: readonly MyMove[]): readonly MyMove[] {
  return moves.reduce<{ readonly best: readonly MyMove[]; readonly run: readonly MyMove[] }>(
    ({ best, run }, move) => {
      if (move.winBefore > 35 || SERIOUS.includes(move.classification)) return { best, run: [] };
      const longer = [...run, move];
      return { best: longer.length > best.length ? longer : best, run: longer };
    },
    { best: [], run: [] },
  ).best;
}

function solidOpening(moves: readonly MyMove[]): string | undefined {
  const opening = moves.filter((move) => move.moveNumber <= 10);
  if (opening.length < 6 || !opening.every((move) => GOOD.includes(move.classification))) return undefined;
  return `Solid opening: your first ${opening.length} moves were all engine-approved, with no inaccuracies.`;
}

function accuracyPraise(game: CoachGame): string | undefined {
  const mine = game.analysis.accuracy[game.mySide];
  const theirs = game.analysis.accuracy[game.mySide === 'white' ? 'black' : 'white'];
  if (mine >= 90) return `High accuracy: ${mine}% across the game.`;
  if (mine >= 75 && mine >= theirs + 8)
    return `You were the more accurate player (${mine}% to your opponent's ${theirs}%).`;
  return undefined;
}

function averageSpentOf(game: CoachGame): number | undefined {
  const spents = game.analysis.moves.flatMap((move) => (move.spent === undefined ? [] : [move.spent]));
  return spents.length > 0 ? spents.reduce((sum, spent) => sum + spent, 0) / spents.length : undefined;
}

function strengthLines(game: CoachGame): string[] {
  const proven = strengths(game);
  if (proven.length === 0) return [];
  return [
    'Strengths in this game (engine-confirmed; acknowledge at most one, briefly):',
    ...proven.map((strength) => `- ${strength}`),
  ];
}

function flaggedLines(game: CoachGame, side: string, averageSpent: number | undefined): string[] {
  const { flagged } = game.analysis;
  if (flagged.length === 0) return [`${side} made no inaccuracies, mistakes or blunders — a clean game.`];
  return [
    `${side}'s flagged moves (worst first):`,
    ...worstFirst(flagged)
      .slice(0, MAX_FLAGGED)
      .map((flag) => flaggedLine(game, flag, averageSpent)),
  ];
}

function flaggedLine(game: CoachGame, flag: FlaggedMove, averageSpent: number | undefined): string {
  const move = game.analysis.moves[flag.ply];
  const comment = [
    flag.facts.reason && `${flag.facts.reason}.`,
    flag.facts.refutation.length > 0 && `Best reply: ${flag.facts.refutation.slice(0, 4).join(' ')}.`,
  ]
    .filter(Boolean)
    .join(' ');
  const line = `- ${moveNumberLabel(flag.ply, '...')}${flag.san} (${flag.classification}, win ${flag.winBefore}% -> ${flag.winAfter}%, drop ${winDrop(flag)}); engine preferred ${flag.bestSan}. ${comment}`;
  return line.trimEnd() + timeNote(move?.spent, move?.clock, averageSpent);
}
