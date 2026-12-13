import type { Epd } from '@chessbook/domain/chess/epd';
import { playLine } from '@chessbook/domain/chess/position';
import { San } from '@chessbook/domain/chess/san';
import { Uci } from '@chessbook/domain/chess/uci';
import type { GameSourceName } from '@chessbook/domain/games/game-source';
import { GameAnalysisResponse } from '@chessbook/domain/games/game-analysis-response';
import { GameListItem } from '@chessbook/domain/games/game-list-item';
import { PracticeStep } from '@chessbook/domain/practice/practice-step';
import { RepertoireSummary } from '@chessbook/domain/repertoire/repertoire-summary';
import { TrainOverview } from '@chessbook/domain/train/train-overview';
import { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import type { z } from 'zod';
import type { fakeExplorerClient } from '@chessbook/server/testing/fake-explorer-client';
import type { fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import { parseMoves } from './in-process-api';

type PlayedGame = NonNullable<Parameters<typeof fakeGameSource>[1]>[number];
type ExplorerPosition = NonNullable<NonNullable<Parameters<typeof fakeExplorerClient>[0]>['lichess']>[string];

/** 10:00 UTC on day `date` of November 2026, as an ISO string. */
export function gameDay(date: number): string {
  return new Date(Date.UTC(2026, 10, date, 10)).toISOString();
}

/**
 * A game `me` played as White, for `fakeGameSource(source, [game])` (default: against `rival`, on `gameDay(10)`, won).
 *
 * @example playedGame('chesscom', 'g1', ['e4', 'e5', 'Bc4'], { black: 'alice', playedAt: gameDay(2), result: '0-1' })
 */
export function playedGame(
  source: GameSourceName,
  nativeId: string,
  sans: readonly string[],
  overrides: Partial<Pick<PlayedGame, 'black' | 'blackRating' | 'playedAt' | 'result'>> = {},
): PlayedGame {
  const moves = sans.map((san, index) => (index % 2 === 0 ? `${index / 2 + 1}. ${san}` : san)).join(' ');
  const black = overrides.black ?? 'rival';
  return {
    id: `${source}:${nativeId}`,
    source,
    url: `https://example.com/${nativeId}`,
    playedAt: overrides.playedAt ?? gameDay(10),
    white: 'me',
    black,
    whiteRating: 1500,
    blackRating: overrides.blackRating,
    result: overrides.result ?? '1-0',
    timeClass: 'rapid',
    pgn: `[Event "Test"]\n[White "me"]\n[Black "${black}"]\n\n${moves} *\n`,
  };
}

/**
 * An explorer position for `fakeExplorerClient`: each move (UCI) with its game count, all won by White.
 *
 * @example fakeExplorerClient({ lichess: { [epdAfter('e4')]: explorerPosition({ e7e5: 600, c7c5: 400 }) } })
 */
export function explorerPosition(games: Record<string, number>): ExplorerPosition {
  const moves = Object.entries(games).map(([uci, count]) => ({
    uci: Uci.parse(uci),
    // the fakes key on the UCI; the SAN is only shown
    san: San.parse(uci),
    results: { white: count, draws: 0, black: 0 },
  }));
  const total = Object.values(games).reduce((sum, count) => sum + count, 0);
  return { results: { white: total, draws: 0, black: 0 }, moves, topGames: [] };
}

/** EPD after `moves` (as in `parseMoves`: `'1.e4 e5'`) from the start position. */
export function epdAfter(moves: string): Epd {
  const epd = playLine(parseMoves(moves))?.at(-1)?.epdAfter;
  if (!epd) throw new Error(`illegal line ${moves}`);
  return epd;
}

/** An empty White repertoire as the list endpoint answers it. */
export function repertoireSummary(overrides: Partial<z.input<typeof RepertoireSummary>> = {}): RepertoireSummary {
  return RepertoireSummary.parse({
    id: 'white-1',
    name: 'White openings',
    side: 'white',
    mastery: 0,
    savedCount: 0,
    dueCount: 0,
    ...overrides,
  });
}

/** A practice session asking White's move after 1.e4 e5, as the practice endpoints answer it. */
export function practiceStep(overrides: Partial<z.input<typeof PracticeStep>> = {}): PracticeStep {
  return PracticeStep.parse({
    sessionId: 's1',
    status: 'prompt',
    mode: 'individual',
    side: 'white',
    line: ['e2e4', 'e7e5'],
    openingName: "King's Pawn Game",
    dueRemaining: 3,
    correct: 0,
    wrong: 0,
    hintLevel: 0,
    ...overrides,
  });
}

/** A train overview with one analysed game and nothing due. */
export function trainOverview(overrides: Partial<z.input<typeof TrainOverview>> = {}): TrainOverview {
  return TrainOverview.parse({ totalGames: 1, analysedGames: 1, duePuzzles: 0, streak: 0, work: [], ...overrides });
}

/** A blunder after 1.e4 e5 (2.Ke2 played, 2.Nf3 the solution) of a Lichess blitz game against `rival`. */
export function trainPuzzle(overrides: Partial<z.input<typeof TrainPuzzle>> = {}): TrainPuzzle {
  return TrainPuzzle.parse({
    id: epdAfter('1.e4 e5'),
    kind: 'blunder',
    game: {
      id: 'lichess:g1',
      source: 'lichess',
      url: 'https://lichess.org/g1',
      playedAt: '2026-11-28T18:00:00.000Z',
      timeClass: 'blitz',
      opponentName: 'rival',
      opponentRating: 1490,
    },
    mySide: 'white',
    line: ['e2e4', 'e7e5'],
    playedUci: 'e1e2',
    playedSan: 'Ke2',
    solution: ['g1f3'],
    bestScores: [{ cp: 50 }],
    repertoireUcis: [],
    knownMoves: [{ uci: 'e1e2', score: { cp: -200 } }],
    ...overrides,
  });
}

/** A listed game: a White loss that left the repertoire with 3.Bc4 instead of 3.Nf3. */
export function aGameListItem(overrides: Partial<z.input<typeof GameListItem>> = {}): GameListItem {
  return GameListItem.parse({
    gameId: 'lichess:g1',
    source: 'lichess',
    url: 'https://lichess.org/g1',
    playedAt: '2026-11-28T18:00:00.000Z',
    mySide: 'white',
    opponent: 'magnus',
    opponentRating: 1620,
    result: 'loss',
    openingName: "King's Pawn Game",
    moves: ['e2e4', 'e7e5', 'f1c4'],
    sanMoves: ['e4', 'e5', 'Bc4'],
    offBook: { kind: 'mistake', repertoireId: 'rep-white', ply: 2, expectedUci: 'g1f3', expectedSan: 'Nf3' },
    ...overrides,
  });
}

/**
 * A finished analysis of `aGameListItem()` (1.e4 e5 2.Bc4, me White): 2.Bc4 is a blunder (+0.4 → −2.5, win 55 → 30),
 * Nf3 was best.
 */
export function aGameAnalysis(overrides: Partial<z.input<typeof GameAnalysisResponse>> = {}): GameAnalysisResponse {
  const position = (winWhite: number, cp: number, bestUci?: string) => ({
    score: { cp },
    winWhite,
    ...(bestUci && { bestUci }),
  });
  return GameAnalysisResponse.parse({
    status: 'done',
    result: {
      depth: 16,
      engine: 'Stockfish 17',
      accuracy: { white: 71.5, black: 96 },
      counts: {
        white: { blunders: 1, mistakes: 0, inaccuracies: 0 },
        black: { blunders: 0, mistakes: 0, inaccuracies: 0 },
      },
      positions: [position(52, 20, 'e2e4'), position(55, 35, 'e7e5'), position(55, 40, 'g1f3'), position(30, -250)],
      moves: [
        { san: 'e4', uci: 'e2e4', classification: 'best', accuracy: 100 },
        { san: 'e5', uci: 'e7e5' },
        { san: 'Bc4', uci: 'f1c4', classification: 'blunder', accuracy: 43 },
      ],
      flagged: [
        {
          ply: 2,
          side: 'white',
          san: 'Bc4',
          uci: 'f1c4',
          classification: 'blunder',
          winBefore: 55,
          winAfter: 30,
          bestSan: 'Nf3',
          bestUci: 'g1f3',
          facts: {
            bestLine: ['Nf3', 'Nc6'],
            alternatives: [],
            criticality: 'only-move',
            refutation: ['Nf6', 'd3'],
            reason: 'Loses a bishop',
          },
        },
      ],
    },
    ...overrides,
  });
}
