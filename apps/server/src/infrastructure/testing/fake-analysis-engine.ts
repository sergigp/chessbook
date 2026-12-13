import { toEpd } from '@chessbook/domain/chess/position';
import type { EngineLine } from '../../domain/analysis/engine-analysis';
import type { AnalysisEngine } from '../repositories/uci-analysis-engine';

export interface FakeAnalysisEngine extends AnalysisEngine {
  /** Lines answered for a position (FEN or EPD); `multiPv` keeps the first ones. */
  setLines(fenOrEpd: string, lines: readonly EngineLine[]): void;
  /** Analyses of this position throw, as an engine that exited. */
  failOn(fenOrEpd: string): void;
  /** Answers the position again after `failOn`. */
  recover(fenOrEpd: string): void;
  /** FENs analysed, in order, with the requested line count. */
  readonly requests: { readonly fen: string; readonly multiPv: number; readonly newGame?: true }[];
}

/** Answers scripted lines per position, `{ cp: 0 }` without a pv elsewhere. */
export function fakeAnalysisEngine(): FakeAnalysisEngine {
  const lines = new Map<string, readonly EngineLine[]>();
  const failing = new Set<string>();
  const requests: { fen: string; multiPv: number; newGame?: true }[] = [];
  const key = (fen: string) => toEpd(fen) ?? fen;
  return {
    kind: 'wasm',
    requests,
    setLines: (fen, answer) => lines.set(key(fen), answer),
    failOn: (fen) => failing.add(key(fen)),
    recover: (fen) => failing.delete(key(fen)),
    analyse: async (fen, { depth, multiPv = 1, newGame }) => {
      requests.push({ fen, multiPv, ...(newGame && { newGame }) });
      if (failing.has(key(fen))) throw new Error('engine exited');
      const answer = lines.get(key(fen)) ?? [{ score: { cp: 0 }, pv: [] }];
      return { depth, lines: answer.slice(0, multiPv) };
    },
    close: () => undefined,
  };
}
