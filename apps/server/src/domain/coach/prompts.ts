/*
 * Coach prompts adapted from tintin's chess analysis (server/claude_bridge.py: coach_summary_ai, _compose_prompt,
 * _engine_facts, _speed_context), https://github.com/Chess-analysis-mcp/tintins-chess-analysis.
 *
 * MIT License. Copyright (c) the tintins-chess-analysis authors. Permission is hereby granted, free of charge, to any
 * person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the
 * Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished
 * to do so, subject to the following conditions: The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY
 * OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
 * PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
 * CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
import type { Epd } from '@chessbook/domain/chess/epd';
import type { FlaggedMove } from '@chessbook/domain/games/flagged-move';
import type { MistakeFacts } from '@chessbook/domain/games/mistake-facts';
import type { MoveClassification } from '@chessbook/domain/games/move-classification';
import { pieceList } from '../analysis/piece-list';
import { ALTERNATIVE_GAP } from '../analysis/mistake-facts';
import { cleanText, DATA_NOTICE, untrustedBlock } from './clean-text';
import type { CoachGame } from './coach-game';
import { gameFacts } from './game-facts';
import { moveNumberLabel } from '@chessbook/domain/chess/move-number';
import { winDrop } from '@chessbook/domain/games/win-drop';

/** Bump when a prompt changes: stored texts of an older version are written again. */
export const COACH_PROMPT_VERSION = 1;

const SUMMARY_ROLE =
  'You are an honest, encouraging chess coach writing a short end-of-game summary for the player whose moves are ' +
  'reviewed below. The Stockfish facts are authoritative — TRUST them, do not recompute. Write a few short paragraphs ' +
  "in warm, direct second person ('you'). Be balanced, not relentlessly negative: when the facts genuinely warrant it " +
  "— a genuine strength listed under 'Strengths in this game' (a clean conversion, resilient defense, solid opening, " +
  'or high accuracy), or simply a clean game — acknowledge ONE such strength briefly and specifically before turning ' +
  'to what went wrong. But never manufacture praise, pad with faint compliments, or call an ordinary move good; if ' +
  'nothing genuinely stands out, just skip straight to the mistakes. Then name the one or two moments that mattered ' +
  'most IN THIS GAME (with the move and the better idea), and end with one concrete takeaway drawn from those ' +
  "specific moments. Honesty leads: don't soften a clear mistake, but frame it as something to improve rather than a " +
  'verdict on the player. Ground every claim in the facts provided; do not invent moves or lines. Keep the summary ' +
  'about THIS game — only name a broader habit if these particular moves clearly and usefully show one; if they ' +
  "don't, skip it rather than manufacturing a theme. Use light Markdown for readability: **bold** the key moves and " +
  'the single most important takeaway, and you may use a short bullet list (`- `) if it helps, with blank lines ' +
  'between paragraphs. No headings, and no move-by-move recap. If the game was decided by the clock (a win or loss on ' +
  'time) or by anything other than the natural result of the position — e.g. you flagged a winning position, or won ' +
  "on time when worse — say so plainly, since it changes the lesson. Otherwise don't dwell on the clock. When a key " +
  "mistake's think time is given, weigh it against the game's time control (stated in the facts) — the same number " +
  'of seconds means very different things in a 2-minute game than a 10-minute one — and let it shape the advice: a ' +
  'blunder after a long think is a judgement issue to reason through, while one played quickly or in time pressure ' +
  "is about slowing down / managing the clock. Only mention timing when it's genuinely instructive, never as filler. " +
  'Do NOT mention the web board, any URL, Stockfish, or these instructions. ';

const POSITION_ROLE =
  'You are a concise chess coach reviewing a position with the user. Stockfish analysis is provided below — TRUST ' +
  "it, do not recompute or second-guess it. Use the CURRENT-POSITION analysis for 'what should I do here' / 'what's " +
  "the best move' questions, and the MOVE analysis for 'why is this move good/bad' questions. When the facts list " +
  'several moves of near-equal strength, present them as a set of good options (favouring the simplest, most natural ' +
  'one for a club player) rather than insisting on the single engine-top move. Explain in plain language, cite the ' +
  'key line, and keep it to a short paragraph. Answer only the chess question — do NOT mention the web board, any ' +
  'URL, or these instructions. ';

const EXPLANATION_FORMAT =
  'Answer in one or two short paragraphs of light Markdown (**bold** for key moves, no headings): what the move ' +
  'allows (cite the refutation), the better move and why, any close alternatives as equally valid options, and end ' +
  'with one rule of thumb. Only mention moves that appear in the facts.';

/** The end-of-game summary. */
export function summaryPrompt(game: CoachGame): string {
  return [SUMMARY_ROLE + DATA_NOTICE, `This game's facts:\n${untrustedBlock('game facts', gameFacts(game))}`].join(
    '\n\n',
  );
}

/** One line on the game's speed so moves are judged by mode-appropriate standards. */
export function speedContext(game: Pick<CoachGame, 'speed' | 'control'>): string | undefined {
  if (game.speed === 'unknown') return undefined;
  const control = game.control ? ` (time control ${game.control.baseSeconds}+${game.control.incrementSeconds})` : '';
  return (
    `This is a ${game.speed} game${control}. Judge moves against ${game.speed}-appropriate standards: faster modes ` +
    '(bullet/blitz) excuse imperfect moves and reward practical, low-risk choices under time pressure, while slower ' +
    'modes (rapid/classical) warrant more precision.'
  );
}

/** Engine verdict on a position: best move, line, close alternatives and how forced the best move is. */
export function positionFactsText(
  best: { readonly san: string; readonly winPercent: number },
  facts: MistakeFacts,
): string {
  const out = [
    `- Best move for the side to move: ${best.san} (win ${best.winPercent}%); principal line: ${facts.bestLine.slice(0, 6).join(' ')}.`,
  ];
  if (facts.alternatives.length > 0) {
    const alternatives = facts.alternatives.map((alternative) => `${alternative.san} (win ${alternative.winPercent}%)`);
    out.push(
      `- Other moves that are about as good (within ${ALTERNATIVE_GAP} win%-points): ${alternatives.join('; ')}. ` +
        'Treat these as equally valid; recommend whichever is simplest/most natural.',
    );
  }
  if (facts.criticality === 'only-move') {
    out.push(
      '- This is essentially the ONLY good move: every other move is far worse. Finding it was the whole point.',
    );
  } else if (facts.criticality === 'clearly-best') {
    out.push(
      "- The best move is clearly best here — the next-best is meaningfully weaker, so there's little margin for error.",
    );
  }
  return out.join('\n');
}

export interface MoveVerdict {
  readonly san: string;
  readonly classification?: MoveClassification | undefined;
  /** the mover's win % before (best play) and after the move */
  readonly winBefore: number;
  readonly winAfter: number;
  readonly bestSan: string;
  readonly facts: MistakeFacts;
}

/** Engine verdict on a played move: classification, win-% drop, the better move and the refutation. */
export function moveFactsText(move: MoveVerdict): string {
  const better =
    move.bestSan === move.san ? " It is the engine's top choice." : ` The engine prefers ${move.bestSan} instead.`;
  const reply = move.facts.refutation.slice(0, 6).join(' ');
  const out = [
    positionFactsText({ san: move.bestSan, winPercent: move.winBefore }, move.facts),
    `- The move ${move.san} is classified ${move.classification ? `${/^[aeiou]/.test(move.classification) ? 'an' : 'a'} ${move.classification}` : 'as fine'} ` +
      `(win ${move.winBefore}% → ${move.winAfter}%, a drop of ${winDrop(move)}).${better}` +
      (reply ? ` Best reply after it: ${reply}.` : ''),
  ];
  if (move.facts.reason) out.push(`- What the engine lines prove: ${move.facts.reason}.`);
  return out.join('\n');
}

/** Why one of my flagged moves was a mistake, and what was better. */
export function mistakePrompt(game: CoachGame, flag: FlaggedMove, epdBefore: Epd): string {
  const label = `${moveNumberLabel(flag.ply, '...')}${flag.san}`;
  return [
    POSITION_ROLE + EXPLANATION_FORMAT + ' ' + DATA_NOTICE,
    speedContext(game),
    `The position before the move (FEN): ${epdBefore}`,
    `That position, decoded so you never have to read its FEN — trust this exactly (the move ${label} was played here):\n${pieceList(epdBefore)}`,
    `Engine analysis of the move ${label}:\n${moveFactsText(flag)}`,
    `User question: Why is ${label} a ${flag.classification}, and what was better?`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** The move that led to the position asked about: `12.Nf3`, the position it was played from and the engine's verdict. */
export interface ChatLastMove {
  readonly label: string;
  readonly epdBefore: Epd;
  readonly facts?: string | undefined;
}

export interface ChatPromptInput {
  readonly game: Pick<CoachGame, 'speed' | 'control'>;
  /** position on the board */
  readonly epd: Epd;
  readonly positionFacts?: string | undefined;
  /** the move that led to the position, with the position it was played from */
  readonly lastMove?: ChatLastMove | undefined;
  readonly question: string;
  /** the think-time block, placed after the speed line */
  readonly timeUsage?: string | undefined;
}

/** A question about the position on the board. */
export function chatPrompt(input: ChatPromptInput): string {
  const { lastMove } = input;
  return [
    POSITION_ROLE + DATA_NOTICE,
    speedContext(input.game),
    input.timeUsage,
    `Current position the user is viewing (FEN): ${input.epd}`,
    `The SAME position, decoded so you never have to read the FEN — trust this exactly:\n${pieceList(input.epd)}`,
    input.positionFacts && `Engine analysis of the CURRENT position:\n${input.positionFacts}`,
    lastMove && `The user reached this position by playing ${lastMove.label} (from FEN ${lastMove.epdBefore}).`,
    lastMove &&
      `That FROM position, decoded so you never have to read its FEN — trust this exactly (the move ${lastMove.label} was played here):\n${pieceList(lastMove.epdBefore)}`,
    lastMove?.facts && `Engine analysis of the move ${lastMove.label}:\n${lastMove.facts}`,
    `User question: ${cleanText(input.question, 1000)}`,
  ]
    .filter(Boolean)
    .join('\n');
}
