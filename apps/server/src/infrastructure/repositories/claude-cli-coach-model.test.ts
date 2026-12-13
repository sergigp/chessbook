import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CoachModelError,
  createClaudeCliCoachModel,
  MISSING_MESSAGE,
  SIGNED_OUT_MESSAGE,
  TIMEOUT_MESSAGE,
} from './claude-cli-coach-model';

const FIXTURES = join(import.meta.dirname, '__fixtures__/claude');

describe('claude CLI coach model', () => {
  const saved = process.env.ANTHROPIC_API_KEY;
  beforeEach(() => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-not-used';
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = saved;
  });

  it('should answer with the text, session and model of the CLI', async () => {
    const cli = stubCli('success.json');

    const answer = await createClaudeCliCoachModel({ command: cli.command }).complete('Summarise');

    expect(answer).toEqual({
      text: 'You won a sharp game. **12.Nxe5** was the key moment.\n\n- Next time, check every capture.',
      sessionId: '5f1c2a9e-0d7b-4c11-9a52-1b0f7c3e8d21',
      model: 'claude-sonnet-5-5',
    });
  });

  it('should run the CLI without tools, MCP servers or an API key', async () => {
    const cli = stubCli('success.json');

    await createClaudeCliCoachModel({ command: cli.command, model: 'sonnet' }).complete('Summarise');

    expect({ ...cli.call(), cwd: cli.call().cwd === tmpdir() }).toEqual({
      args: ['-p', 'Summarise', '--output-format', 'json', '--tools', '', '--strict-mcp-config', '--model', 'sonnet'],
      apiKey: false,
      cwd: true,
    });
  });

  it('should continue a conversation', async () => {
    const cli = stubCli('success.json');

    await createClaudeCliCoachModel({ command: cli.command }).chat('And Bd7?', 'session-1');

    expect(cli.call().args.slice(-2)).toEqual(['--resume', 'session-1']);
  });

  it('should report a signed-out CLI from the /login answer until the recheck', async () => {
    const cli = stubCli('login.json');
    let now = 0;
    const model = createClaudeCliCoachModel({ command: cli.command, now: () => now });

    const answer = await failure(model.complete('Summarise'));
    const statuses = [await model.status()];
    now = 11 * 60_000;
    statuses.push(await model.status());

    expect(answer).toEqual({ reason: 'signed-out', message: SIGNED_OUT_MESSAGE });
    expect(statuses).toEqual(['signed-out', 'available']);
  });

  it('should report an exhausted usage limit', async () => {
    const cli = stubCli('limit.json');

    const answer = await failure(createClaudeCliCoachModel({ command: cli.command }).complete('Summarise'));

    expect(answer).toEqual({ reason: 'limit', message: 'Your Claude usage limit looks exhausted; try again later.' });
  });

  it('should report a failing CLI with its first error line', async () => {
    const cli = stubCli('crash');

    const answer = await failure(createClaudeCliCoachModel({ command: cli.command }).complete('Summarise'));

    expect(answer).toEqual({ reason: 'failed', message: 'The coach failed: Error: something broke' });
  });

  it('should give up on a CLI that does not answer in time', async () => {
    const cli = stubCli('hang');

    const answer = await failure(
      createClaudeCliCoachModel({ command: cli.command }).complete('Summarise', { timeoutMs: 300 }),
    );

    expect(answer).toEqual({ reason: 'timeout', message: TIMEOUT_MESSAGE });
  });

  it('should report a missing CLI', async () => {
    const model = createClaudeCliCoachModel({ command: join(tmpdir(), 'no-such-claude') });

    const answer = await failure(model.complete('Summarise'));

    expect(answer).toEqual({ reason: 'missing', message: MISSING_MESSAGE });
    expect(await model.status()).toBe('missing');
  });

  it('should report an installed CLI as available', async () => {
    const cli = stubCli('success.json');

    expect(await createClaudeCliCoachModel({ command: cli.command }).status()).toBe('available');
  });

  it('should run the CLI without a model or session unless given', async () => {
    const cli = stubCli('success.json');

    await createClaudeCliCoachModel({ command: cli.command }).complete('Summarise');

    expect(cli.call().args).toEqual([
      '-p',
      'Summarise',
      '--output-format',
      'json',
      '--tools',
      '',
      '--strict-mcp-config',
    ]);
  });

  it('should recheck a signed-out CLI after ten minutes', async () => {
    const cli = stubCli('login.json');
    let now = 1_000;
    const model = createClaudeCliCoachModel({ command: cli.command, now: () => now });
    await failure(model.complete('Summarise'));

    now = 1_000 + 10 * 60_000 - 1;
    const statuses = [await model.status()];
    now = 1_000 + 10 * 60_000;
    statuses.push(await model.status());

    expect(statuses).toEqual(['signed-out', 'available']);
  });

  it('should count a CLI as signed in again once it answers', async () => {
    const cli = stubCli('login.json');
    const model = createClaudeCliCoachModel({ command: cli.command, now: () => 0 });
    await failure(model.complete('Summarise'));

    cli.answerWith('success.json');
    await model.complete('Summarise');

    expect(await model.status()).toBe('available');
  });

  it('should take /login as an answer only when the model was called and billed', async () => {
    const answered = stubCli('login-answered.json');
    const unbilled = stubCli('login-no-usage.json');

    const answers = [
      (await createClaudeCliCoachModel({ command: answered.command }).complete('Summarise')).text,
      (await failure(createClaudeCliCoachModel({ command: unbilled.command }).complete('Summarise'))).reason,
    ];

    expect(answers).toEqual(['/login', 'signed-out']);
  });

  it('should report a signed-out CLI from an authentication error', async () => {
    const cli = stubCli('unauthorized.json');
    const model = createClaudeCliCoachModel({ command: cli.command, now: () => 0 });

    const answer = await failure(model.complete('Summarise'));

    expect(answer).toEqual({ reason: 'signed-out', message: SIGNED_OUT_MESSAGE });
    expect(await model.status()).toBe('signed-out');
  });

  it('should report an error answer, an unfinished run or a missing result as a failure', async () => {
    const failures = await Promise.all(
      ['error.json', 'max-turns.json', 'no-result.json'].map(async (fixture) => {
        return failure(createClaudeCliCoachModel({ command: stubCli(fixture).command }).complete('Summarise'));
      }),
    );

    expect(failures).toEqual([
      { reason: 'failed', message: 'The coach failed: Something odd happened' },
      { reason: 'failed', message: 'The coach failed: Stopped after one turn' },
      { reason: 'failed', message: 'The coach failed: {' },
    ]);
  });

  it('should report an unreadable or empty answer with its first line, capped', async () => {
    const failures = await Promise.all(
      ['garbage.txt', 'empty.txt'].map(async (fixture) => {
        return failure(createClaudeCliCoachModel({ command: stubCli(fixture).command }).complete('Summarise'));
      }),
    );

    expect(failures).toEqual([
      { reason: 'failed', message: `The coach failed: ${'x'.repeat(300)}` },
      { reason: 'failed', message: 'The coach failed: unknown error' },
    ]);
  });

  it('should report a CLI that cannot be run as missing', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'stub-claude-'));
    const command = join(dir, 'claude');
    writeFileSync(command, '#!/bin/sh\n');
    chmodSync(command, 0o644);
    const model = createClaudeCliCoachModel({ command });

    const answer = await failure(model.complete('Summarise'));

    expect(answer).toEqual({ reason: 'missing', message: MISSING_MESSAGE });
    expect(await model.status()).toBe('missing');
  });

  it('should read a failed run from its answer, not from the numbers around it', async () => {
    const answer = await failure(
      createClaudeCliCoachModel({ command: stubCli('fail:overloaded.json').command }).complete('Summarise'),
    );

    expect(answer).toEqual({ reason: 'failed', message: 'The coach failed: API Error: 529 Overloaded' });
  });
});

/** An executable that runs the stub CLI with `fixture` (`answerWith` swaps it) and logs its call to `log`. */
function stubCli(fixture: string): {
  command: string;
  call: () => { args: string[]; apiKey: boolean; cwd: string };
  answerWith: (fixture: string) => void;
} {
  const dir = mkdtempSync(join(tmpdir(), 'stub-claude-'));
  const log = join(dir, 'call.json');
  const command = join(dir, 'claude');
  const answerWith = (next: string) => {
    const answer =
      next === 'hang' || next === 'crash'
        ? next
        : next.startsWith('fail:')
          ? `fail:${join(FIXTURES, next.slice('fail:'.length))}`
          : join(FIXTURES, next);
    writeFileSync(
      command,
      `#!/bin/sh\nexec "${process.execPath}" "${join(FIXTURES, 'stub-claude.mjs')}" "${answer}" "${log}" "$@"\n`,
    );
    chmodSync(command, 0o755);
  };
  answerWith(fixture);
  return {
    command,
    call: () => JSON.parse(readFileSync(log, 'utf8')) as { args: string[]; apiKey: boolean; cwd: string },
    answerWith,
  };
}

/** The reason and message of the error `answer` was rejected with; fails the test when it resolved. */
async function failure(
  answer: Promise<unknown>,
): Promise<{ readonly reason: CoachModelError['reason']; readonly message: string }> {
  const error: unknown = await answer.then(
    () => new Error('expected the coach to fail'),
    (rejection: unknown) => rejection,
  );
  if (!(error instanceof CoachModelError)) throw error;
  return { reason: error.reason, message: error.message };
}
