import type { Epd } from '@chessbook/domain/chess/epd';
import { epdAfterLine, playSan } from '@chessbook/domain/chess/position';
import type { Uci } from '@chessbook/domain/chess/uci';

/** A move as written in the text: where it is and the ply (index in the game) its number gives it. */
interface WrittenMove {
  readonly start: number;
  readonly end: number;
  readonly index: number;
  readonly san: string;
}

interface ResolvedMove {
  readonly start: number;
  readonly end: number;
  readonly target: CoachMoveTarget;
}

const SAN = String.raw`(?:O-O-O|O-O|0-0-0|0-0|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|(?:[a-h]x)?[a-h][1-8](?:=[QRBN])?)[+#]?[!?]{0,2}(?![\w-])`;
const NUMBER = String.raw`(\d{1,3})(\.{3}|…|\.) ?`;
/** `15.Nf3`, `15... Nxe4`: the start of a run. */
const NUMBERED_MOVE = new RegExp(String.raw`(?<![\w.])${NUMBER}(${SAN})`, 'g');
/** A move right after another one, numbered or not. */
const NEXT_MOVE = new RegExp(String.raw`\s+(?:${NUMBER})?(${SAN})`, 'y');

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
export function coachTextParts(text: string, game: CoachGame): CoachTextPart[] {
  return textWithMoves(
    text,
    moveRuns(text).flatMap((run) => resolveRun(run, game)),
  );
}

/**
 * `coachTextParts` for consecutive pieces of one text (the spans of a block): runs of moves are found over the whole
 * text, so a run split by bold markers stays one run, then the parts are cut back at each piece's bounds.
 */
export function coachPiecesParts(pieces: readonly string[], game: CoachGame): CoachTextPart[][] {
  const parts = coachTextParts(pieces.join(''), game);
  const partStarts = starts(parts.map((part) => part.text));
  return starts(pieces).map((from, index) => {
    const to = from + (pieces[index]?.length ?? 0);
    return parts.flatMap((part, partIndex) => {
      const partStart = partStarts[partIndex] ?? 0;
      const start = Math.max(from, partStart);
      const end = Math.min(to, partStart + part.text.length);
      return start < end ? [{ ...part, text: part.text.slice(start - partStart, end - partStart) }] : [];
    });
  });
}

/** Where each of consecutive texts starts. */
function starts(texts: readonly string[]): number[] {
  return texts.map((_, index) => texts.slice(0, index).join('').length);
}

/** The runs of moves of the text: a numbered move and those written right after it. */
function moveRuns(text: string): WrittenMove[][] {
  return [...text.matchAll(NUMBERED_MOVE)].reduce<WrittenMove[][]>((runs, match) => {
    const [written, number, dots, san = ''] = match;
    const taken = runs.at(-1)?.at(-1)?.end ?? 0;
    if (match.index < taken) return runs;
    const first = { start: match.index, end: match.index + written.length, index: plyIndex(number, dots), san };
    return [...runs, followedRun(text, [first])];
  }, []);
}

function followedRun(text: string, run: readonly WrittenMove[]): WrittenMove[] {
  const last = run.at(-1);
  if (!last) return [...run];
  NEXT_MOVE.lastIndex = last.end;
  const match = NEXT_MOVE.exec(text);
  if (!match) return [...run];
  const [written, number, dots, san = ''] = match;
  const index = last.index + 1;
  // a number out of sequence starts a run of its own
  if (number !== undefined && plyIndex(number, dots) !== index) return [...run];
  const start = last.end + written.length - written.trimStart().length;
  return followedRun(text, [...run, { start, end: last.end + written.length, index, san }]);
}

function plyIndex(number: string | undefined, dots: string | undefined): number {
  return 2 * (Number(number) - 1) + (dots === '.' ? 0 : 1);
}

/**
 * The run's moves that are the game's lead to their ply; from the first that is not, the legal moves of the run are one
 * variation from the position before it.
 */
function resolveRun(run: readonly WrittenMove[], game: CoachGame): ResolvedMove[] {
  const differs = run.findIndex((move) => bare(move.san) !== bare(game.sans[move.index] ?? ''));
  const played = differs === -1 ? run : run.slice(0, differs);
  const inGame = played.map(({ start, end, index }): ResolvedMove => ({
    start,
    end,
    target: { kind: 'ply', ply: index + 1 },
  }));
  return [...inGame, ...variation(run.slice(played.length), game)];
}

function variation(run: readonly WrittenMove[], game: CoachGame): ResolvedMove[] {
  const [first] = run;
  if (!first || first.index > game.moves.length) return [];
  const epd = epdAfterLine(game.moves.slice(0, first.index));
  const moves = epd
    ? legalMoves(
        epd,
        run.map((move) => bare(move.san)),
      )
    : [];
  const target: CoachMoveTarget = { kind: 'variation', ply: first.index, moves };
  return run.slice(0, moves.length).map(({ start, end }) => ({ start, end, target }));
}

/** The UCIs of `sans` played from `epd`, up to the first illegal one. */
function legalMoves(epd: Epd, [san, ...rest]: readonly string[]): Uci[] {
  const played = san === undefined ? undefined : playSan(epd, san);
  return played ? [played.uci, ...legalMoves(played.epdAfter, rest)] : [];
}

/** SAN without check marks and annotations, castling spelt with letters. */
function bare(san: string): string {
  return san.replace(/[+#!?]+$/, '').replaceAll('0', 'O');
}

function textWithMoves(text: string, moves: readonly ResolvedMove[]): CoachTextPart[] {
  const ends = [0, ...moves.map((move) => move.end)];
  const parts = moves.flatMap(({ start, end, target }, index): CoachTextPart[] => [
    { kind: 'text', text: text.slice(ends[index], start) },
    { kind: 'move', text: text.slice(start, end), target },
  ]);
  const rest: CoachTextPart = { kind: 'text', text: text.slice(ends.at(-1)) };
  return [...parts, rest].filter((part) => part.text !== '');
}
