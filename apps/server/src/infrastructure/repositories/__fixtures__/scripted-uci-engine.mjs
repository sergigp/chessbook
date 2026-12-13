/* global process */
// UCI engine for tests. argv[2]: the best line's score (side to move, default `cp -35`), or `hang` (never answers
// `go`). argv[3]: optional marker file; when it does not exist the engine creates it and exits on its first `go` (a
// crash that a restarted engine does not repeat). Prints one line per MultiPV: the score given with pv e7e5 g1f3,
// then cp -80 pv c7c5, then cp -120 pv d7d6.
import { existsSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const score = process.argv[2] ?? 'cp -35';
const crashMarker = process.argv[3];
const LINES = [
  `score ${score} nodes 100 pv e7e5 g1f3`,
  'score cp -80 nodes 100 pv c7c5',
  'score cp -120 nodes 100 pv d7d6',
];
let multiPv = 1;

createInterface({ input: process.stdin }).on('line', (line) => {
  if (line === 'uci') process.stdout.write('id name scripted\nuciok\n');
  if (line === 'isready') process.stdout.write('readyok\n');
  const option = /^setoption name MultiPV value (\d+)/.exec(line)?.[1];
  if (option) multiPv = Number(option);
  const depth = /^go depth (\d+)/.exec(line)?.[1];
  if (!depth || score === 'hang') return;
  if (crashMarker && !existsSync(crashMarker)) {
    writeFileSync(crashMarker, 'crashed');
    process.exit(1);
  }
  process.stdout.write('info depth 1 seldepth 1 multipv 1 score cp 12 nodes 1 pv d7d5\n');
  process.stdout.write(`info depth ${depth} seldepth 3 multipv 1 score cp 999 lowerbound nodes 50 pv h7h6\n`);
  LINES.slice(0, multiPv).forEach((text, index) =>
    process.stdout.write(`info depth ${depth} seldepth 4 multipv ${index + 1} ${text}\n`),
  );
  process.stdout.write('bestmove e7e5 ponder g1f3\n');
});
