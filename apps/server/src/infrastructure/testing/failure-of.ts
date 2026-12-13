import type { Result } from 'better-result';

/**
 * The tag, message and fields of a failed result's error as a plain object, `undefined` for a success. A tagged error
 * is iterable (for `yield*`), so `toEqual` cannot compare a `Result` or the error itself.
 */
export function failureOf(result: Result<unknown, Error>): Record<string, unknown> | undefined {
  return result.match({
    ok: () => undefined,
    err: (error) => ({
      ...Object.fromEntries(Object.entries(error).filter(([key]) => key !== 'name')),
      message: error.message,
    }),
  });
}
