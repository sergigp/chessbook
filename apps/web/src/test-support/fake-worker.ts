import { vi } from 'vitest';

/**
 * Stand-in for the Stockfish web worker: records the UCI commands and emits the engine's output lines on demand.
 * Install with `vi.stubGlobal('Worker', FakeWorker)`; empty `FakeWorker.instances` after each test.
 *
 * @example
 * vi.stubGlobal('Worker', FakeWorker);
 * const worker = FakeWorker.instances[0];
 * act(() => worker.emit('info depth 10 score cp 31 pv e2e4 e7e5'));
 * expect(worker.sent).toEqual(['uci', 'isready', ...]);
 */
export class FakeWorker {
  static readonly instances: FakeWorker[] = [];
  readonly sent: string[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;

  constructor() {
    FakeWorker.instances.push(this);
  }

  postMessage(command: string): void {
    this.sent.push(command);
  }

  emit(line: string): void {
    this.onmessage?.(new MessageEvent('message', { data: line }));
  }

  /** Answers every `go` from now on with the info lines given for the searched position, then its `bestmove`. */
  static answerSearches(
    answer: (epd: string) => { readonly info: readonly string[]; readonly bestMove: string },
  ): void {
    const post = FakeWorker.prototype.postMessage;
    vi.spyOn(FakeWorker.prototype, 'postMessage').mockImplementation(function (this: FakeWorker, command: string) {
      post.call(this, command);
      if (!command.startsWith('go ')) return;
      const epd = this.sent.findLast((line) => line.startsWith('position fen '))?.slice(13, -4) ?? '';
      queueMicrotask(() => {
        const { info, bestMove } = answer(epd);
        info.forEach((line) => this.emit(line));
        this.emit(`bestmove ${bestMove}`);
      });
    });
  }
}
