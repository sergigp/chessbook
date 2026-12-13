import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { z } from 'zod';

/** Whether the coach can run: `missing` = no CLI, `signed-out` = the CLI is not logged in. */
export type CoachModelStatus = 'available' | 'missing' | 'signed-out';

export interface CoachAnswer {
  readonly text: string;
  /** conversation to `--resume` for a follow-up */
  readonly sessionId?: string | undefined;
  /** model that answered, when the CLI says */
  readonly model?: string | undefined;
}

/**
 * A language model that writes coaching from a self-contained prompt. Both answers throw a {@link CoachModelError}
 * when the model cannot answer.
 */
export interface CoachModel {
  status(): Promise<CoachModelStatus>;
  /** One-off answer (summaries, explanations). */
  complete(prompt: string, options?: { readonly timeoutMs?: number }): Promise<CoachAnswer>;
  /** Answer continuing the conversation `sessionId` when given. */
  chat(prompt: string, sessionId?: string): Promise<CoachAnswer>;
}

/** Why the model did not answer: no CLI, not signed in, usage limit, too slow, anything else. */
export type CoachModelFailure = 'missing' | 'signed-out' | 'limit' | 'timeout' | 'failed';

/** What a {@link CoachModel} throws when it cannot answer; `message` is meant for the user. */
export class CoachModelError extends Error {
  readonly reason: CoachModelFailure;

  constructor(reason: CoachModelFailure, message: string) {
    super(message);
    this.name = 'CoachModelError';
    this.reason = reason;
  }
}

export const COMPLETE_TIMEOUT_MS = 180_000;
export const CHAT_TIMEOUT_MS = 120_000;
/** After a `/login` answer the coach counts as signed out for this long before it is tried again. */
const SIGNED_OUT_RECHECK_MS = 10 * 60_000;
const VERSION_TIMEOUT_MS = 10_000;

/** Markers of an exhausted usage allowance (from tintin). */
const LIMIT_MARKERS = ['usage limit', 'rate limit', 'credit', 'quota', 'billing', 'limit reached'];
/** Markers of a CLI that could not authenticate (from tintin). */
const AUTH_MARKERS = [
  '401',
  'invalid authentication',
  'failed to authenticate',
  'authentication_error',
  'unauthorized',
  'invalid x-api-key',
  'invalid api key',
];

export const SIGNED_OUT_MESSAGE =
  'The Claude CLI on this machine is not signed in. Run `claude` once in a terminal, sign in with your Claude subscription, then try again.';
export const MISSING_MESSAGE = 'Install and sign in to the Claude CLI to get AI coaching';
export const LIMIT_MESSAGE = 'Your Claude usage limit looks exhausted; try again later.';
export const TIMEOUT_MESSAGE = 'The coach took too long to answer';

const CliOutput = z.object({
  result: z.string().optional(),
  session_id: z.string().optional(),
  is_error: z.boolean().optional(),
  subtype: z.string().optional(),
  total_cost_usd: z.number().optional(),
  usage: z.object({ input_tokens: z.number().optional(), output_tokens: z.number().optional() }).optional(),
  modelUsage: z.record(z.string(), z.unknown()).optional(),
});
type CliOutput = z.infer<typeof CliOutput>;

export interface ClaudeCliOptions {
  /** executable; default `claude` (looked up on the PATH) */
  readonly command?: string | undefined;
  /** `--model` */
  readonly model?: string | undefined;
  readonly now?: () => number;
}

interface RunResult {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly missing: boolean;
  readonly timedOut: boolean;
}

/**
 * The coach on the user's Claude subscription through headless Claude Code (`claude -p`), as tintin does: no shell,
 * no tools, no MCP servers, `ANTHROPIC_API_KEY` removed so the subscription login is used.
 */
export function createClaudeCliCoachModel(options: ClaudeCliOptions = {}): CoachModel {
  const command = options.command ?? 'claude';
  const now = options.now ?? Date.now;
  const state: { signedOutAt?: number } = {};

  const ask = async (prompt: string, timeoutMs: number, sessionId?: string): Promise<CoachAnswer> => {
    const args = [
      '-p',
      prompt,
      '--output-format',
      'json',
      '--tools',
      '',
      '--strict-mcp-config',
      ...(options.model ? ['--model', options.model] : []),
      ...(sessionId ? ['--resume', sessionId] : []),
    ];
    const run = await runCli(command, args, timeoutMs);
    try {
      const answer = toAnswer(run);
      state.signedOutAt = undefined;
      return answer;
    } catch (error) {
      if (error instanceof CoachModelError && error.reason === 'signed-out') state.signedOutAt = now();
      throw error;
    }
  };

  return {
    status: async (): Promise<CoachModelStatus> => {
      const run = await runCli(command, ['--version'], VERSION_TIMEOUT_MS);
      if (run.missing) return 'missing';
      if (state.signedOutAt !== undefined && now() - state.signedOutAt < SIGNED_OUT_RECHECK_MS) return 'signed-out';
      return 'available';
    },
    complete: (prompt, completeOptions) => ask(prompt, completeOptions?.timeoutMs ?? COMPLETE_TIMEOUT_MS),
    chat: (prompt, sessionId) => ask(prompt, CHAT_TIMEOUT_MS, sessionId),
  };
}

function toAnswer(run: RunResult): CoachAnswer {
  if (run.missing) throw new CoachModelError('missing', MISSING_MESSAGE);
  if (run.timedOut) throw new CoachModelError('timeout', TIMEOUT_MESSAGE);
  if (run.code !== 0) throw failureOf(parseOutput(run.stdout)?.result ?? (run.stderr || run.stdout));
  const parsed = parseOutput(run.stdout);
  if (!parsed) throw failureOf(run.stdout);
  const text = (parsed.result ?? '').trim();
  if (isLoginSentinel(parsed, text)) throw new CoachModelError('signed-out', SIGNED_OUT_MESSAGE);
  if (parsed.is_error || (parsed.subtype !== undefined && parsed.subtype !== 'success') || !text) {
    throw failureOf(text || run.stdout);
  }
  const model = parsed.modelUsage ? Object.keys(parsed.modelUsage)[0] : undefined;
  return { text, sessionId: parsed.session_id, model };
}

function parseOutput(stdout: string): CliOutput | undefined {
  try {
    return CliOutput.parse(JSON.parse(stdout));
  } catch {
    return undefined;
  }
}

/** Headless `claude -p` without a login answers exactly `/login` without calling the model (0 tokens, $0). */
function isLoginSentinel(output: CliOutput, text: string): boolean {
  if (text !== '/login') return false;
  const zeroTokens = !output.usage?.input_tokens && !output.usage?.output_tokens;
  return zeroTokens || !output.total_cost_usd;
}

function failureOf(text: string): CoachModelError {
  const lower = text.toLowerCase();
  if (AUTH_MARKERS.some((marker) => lower.includes(marker)))
    return new CoachModelError('signed-out', SIGNED_OUT_MESSAGE);
  if (LIMIT_MARKERS.some((marker) => lower.includes(marker))) return new CoachModelError('limit', LIMIT_MESSAGE);
  const first = text.trim().split('\n')[0] ?? '';
  return new CoachModelError('failed', `The coach failed: ${first.slice(0, 300) || 'unknown error'}`);
}

function runCli(command: string, args: readonly string[], timeoutMs: number): Promise<RunResult> {
  return new Promise((resolve) => {
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    const child = spawn(command, args, { cwd: tmpdir(), env, stdio: ['ignore', 'pipe', 'pipe'] });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    child.stdout.on('data', (chunk: Buffer) => out.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => err.push(chunk));
    child.once('error', (error: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      resolve({
        code: null,
        stdout: '',
        stderr: error.message,
        missing: error.code === 'ENOENT' || error.code === 'EACCES',
        timedOut,
      });
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      resolve({
        code,
        stdout: Buffer.concat(out).toString('utf8'),
        stderr: Buffer.concat(err).toString('utf8'),
        missing: false,
        timedOut,
      });
    });
  });
}
