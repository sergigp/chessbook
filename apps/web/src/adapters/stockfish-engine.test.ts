import { describe, expect, it } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { createStockfishEngine, type EngineEvaluation } from './stockfish-engine';

const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -';

describe('stockfish engine', () => {
  it('should stream evaluations from White point of view', () => {
    const worker = fakeWorker();
    const engine = createStockfishEngine(worker);
    const updates: EngineEvaluation[] = [];
    engine.analyse({ epd: AFTER_E4, depth: 12, onUpdate: (update) => updates.push(update) });
    worker.emit('info depth 1 score cp -30 pv e7e5');
    worker.emit('bestmove e7e5 ponder g1f3');
    expect({ sent: worker.sent, updates }).toEqual({
      sent: ['uci', 'isready', `position fen ${AFTER_E4} 0 1`, 'go depth 12'],
      updates: [
        { depth: 1, cp: 30, mate: undefined, pv: ['e7e5'], bestUci: 'e7e5', done: false },
        { depth: 1, cp: 30, mate: undefined, pv: ['e7e5'], bestUci: 'e7e5', done: true },
      ],
    });
  });

  it('should evaluate a new position once the previous search has stopped', () => {
    const worker = fakeWorker();
    const engine = createStockfishEngine(worker);
    const first: EngineEvaluation[] = [];
    const second: EngineEvaluation[] = [];
    engine.analyse({ epd: START_EPD, depth: 12, onUpdate: (update) => first.push(update) });
    engine.analyse({ epd: AFTER_E4, depth: 12, onUpdate: (update) => second.push(update) });
    worker.emit('info depth 5 score cp 25 pv e2e4');
    worker.emit('bestmove e2e4');
    worker.emit('info depth 1 score cp 10 pv e7e5');
    expect({ sent: worker.sent.slice(2), first, second }).toEqual({
      sent: [`position fen ${START_EPD} 0 1`, 'go depth 12', 'stop', `position fen ${AFTER_E4} 0 1`, 'go depth 12'],
      first: [{ depth: 0, done: true }],
      second: [{ depth: 1, cp: -10, mate: undefined, pv: ['e7e5'], bestUci: 'e7e5', done: false }],
    });
  });

  it('should finish a search with its last evaluation when a new position is asked', () => {
    const worker = fakeWorker();
    const engine = createStockfishEngine(worker);
    const first: EngineEvaluation[] = [];
    const queued: EngineEvaluation[] = [];
    engine.analyse({ epd: START_EPD, depth: 18, onUpdate: (update) => first.push(update) });
    worker.emit('info depth 7 score cp 25 pv e2e4');
    engine.analyse({ epd: AFTER_E4, depth: 18, onUpdate: (update) => queued.push(update) });
    engine.analyse({ epd: AFTER_E4, depth: 12, onUpdate: () => undefined });
    expect({ first: first.at(-1), queued }).toEqual({
      first: { depth: 7, cp: 25, mate: undefined, pv: ['e2e4'], bestUci: 'e2e4', done: true },
      queued: [{ depth: 0, done: true }],
    });
  });

  it('should not interrupt a search with a background one', () => {
    const worker = fakeWorker();
    const engine = createStockfishEngine(worker);
    engine.analyse({ epd: START_EPD, depth: 18, onUpdate: () => undefined });

    engine.analyse({ epd: AFTER_E4, depth: 12, background: true, onUpdate: () => undefined });

    expect(worker.sent.slice(2)).toEqual([`position fen ${START_EPD} 0 1`, 'go depth 18']);
  });

  it('should interrupt a background search for a foreground one', () => {
    const worker = fakeWorker();
    const engine = createStockfishEngine(worker);
    const background: EngineEvaluation[] = [];
    const requeued = { epd: START_EPD, depth: 12, background: true, onUpdate: () => undefined };
    engine.analyse({ ...requeued, onUpdate: (update) => background.push(update) });
    worker.emit('info depth 7 score cp 25 pv e2e4');

    engine.analyse({ epd: AFTER_E4, depth: 18, onUpdate: () => undefined });
    engine.analyse(requeued);
    worker.emit('bestmove e2e4');
    worker.emit('bestmove e7e5');

    expect({ last: background.at(-1), sent: worker.sent.slice(2) }).toEqual({
      last: { depth: 7, cp: 25, mate: undefined, pv: ['e2e4'], bestUci: 'e2e4', done: true },
      sent: [
        `position fen ${START_EPD} 0 1`,
        'go depth 12',
        'stop',
        `position fen ${AFTER_E4} 0 1`,
        'go depth 18',
        `position fen ${START_EPD} 0 1`,
        'go depth 12',
      ],
    });
  });

  it('should report every line of a multi-line search', () => {
    const worker = fakeWorker();
    const engine = createStockfishEngine(worker);
    const updates: EngineEvaluation[] = [];
    engine.analyse({ epd: START_EPD, depth: 16, multiPv: 2, onUpdate: (update) => updates.push(update) });

    worker.emit('info depth 16 multipv 1 score cp 30 pv e2e4 e7e5');
    worker.emit('info depth 16 multipv 2 score cp 10 pv d2d4');

    expect({ option: worker.sent[2], lines: updates.at(-1)?.lines }).toEqual({
      option: 'setoption name MultiPV value 2',
      lines: [
        { cp: 30, mate: undefined, pv: ['e2e4', 'e7e5'] },
        { cp: 10, mate: undefined, pv: ['d2d4'] },
      ],
    });
  });

  it('should ignore output after cancelling', () => {
    const worker = fakeWorker();
    const engine = createStockfishEngine(worker);
    const updates: EngineEvaluation[] = [];
    const cancel = engine.analyse({ epd: START_EPD, depth: 12, onUpdate: (update) => updates.push(update) });
    cancel();
    worker.emit('info depth 5 score cp 25 pv e2e4');
    worker.emit('bestmove e2e4');
    expect({ last: worker.sent.at(-1), updates }).toEqual({ last: 'stop', updates: [] });
  });
});

function fakeWorker() {
  const sent: string[] = [];
  const worker = {
    sent,
    onmessage: null as ((event: MessageEvent) => void) | null,
    postMessage: (message: unknown) => {
      sent.push(String(message));
    },
    emit: (line: string) => worker.onmessage?.({ data: line } as MessageEvent),
  };
  return worker as typeof worker & Pick<Worker, 'postMessage' | 'onmessage'>;
}
