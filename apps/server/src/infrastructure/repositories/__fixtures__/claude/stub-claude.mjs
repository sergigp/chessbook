/* global process, setTimeout */
// A stand-in for the \`claude\` CLI: argv[2] = fixture to print (or "hang"), argv[3] = file to write the call to (argv,
// whether ANTHROPIC_API_KEY was set, cwd), then the arguments the CLI was given.
import { readFileSync, writeFileSync } from 'node:fs';

const [, , fixture, log, ...args] = process.argv;
writeFileSync(log, JSON.stringify({ args, apiKey: 'ANTHROPIC_API_KEY' in process.env, cwd: process.cwd() }));
if (args[0] === '--version') {
  process.stdout.write('2.1.0 (Claude Code)\n');
} else if (fixture === 'hang') {
  setTimeout(() => undefined, 60_000);
} else if (fixture === 'crash') {
  process.stderr.write('Error: something broke\n');
  process.exit(1);
} else if (fixture.startsWith('fail:')) {
  process.stdout.write(readFileSync(fixture.slice('fail:'.length), 'utf8'));
  process.exit(1);
} else {
  process.stdout.write(readFileSync(fixture, 'utf8'));
}
