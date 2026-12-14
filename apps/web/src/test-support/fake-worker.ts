/** What a search of `epd` answers: its info lines, then `bestmove <bestMove>`. */
type SearchAnswer = (epd: string) => { readonly info: readonly string[]; readonly bestMove: string };

/**
 * Stand-in for the Stockfish web worker: records the UCI commands and emits the engine's output lines on demand.
 * Install with `vi.stubGlobal('Worker', FakeWorker)`; call `FakeWorker.reset()` after each test.
 *
 * @example
 * vi.stubGlobal('Worker', FakeWorker);
 * const worker = FakeWorker.instances[0];
 * act(() => worker.emit('info depth 10 score cp 31 pv e2e4 e7e5'));
 * expect(worker.sent).toEqual(['uci', 'isready', ...]);
 */
export class FakeWorker {
  static readonly instances: FakeWorker[] = [];
  private static answer: SearchAnswer | undefined;
  readonly sent: string[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;

  constructor() {
    FakeWorker.instances.push(this);
  }

  /** Answers every `go` from now on with the info lines given for the searched position, then its `bestmove`. */
  static answerSearches(answer: SearchAnswer): void {
    FakeWorker.answer = answer;
  }

  /** Forgets the workers created and stops answering searches. */
  static reset(): void {
    FakeWorker.instances.splice(0);
    FakeWorker.answer = undefined;
  }

  postMessage(command: string): void {
    this.sent.push(command);
    const answer = FakeWorker.answer;
    if (!answer || !command.startsWith('go ')) return;
    const epd = this.sent.findLast((line) => line.startsWith('position fen '))?.slice(13, -4) ?? '';
    queueMicrotask(() => {
      const { info, bestMove } = answer(epd);
      // like the engine, no more variations than asked for
      const asked = this.sent.findLast((line) => line.startsWith('setoption name MultiPV value '));
      const limit = Number(asked?.split(' ').at(-1) ?? 1);
      info.filter((line) => Number(/ multipv (\d+) /.exec(line)?.[1] ?? 1) <= limit).forEach((line) => this.emit(line));
      this.emit(`bestmove ${bestMove}`);
    });
  }

  emit(line: string): void {
    this.onmessage?.(new MessageEvent('message', { data: line }));
  }
}
