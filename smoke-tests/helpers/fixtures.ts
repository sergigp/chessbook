import { test as base, expect } from '@playwright/test';
import { join } from 'node:path';
import { startExternalServices, type ExternalServices } from '../stubs/external-services';
import { ChessbookApi } from './api';
import { startChessbookServer, type ChessbookServer } from './chessbook-server';
import { REPO_ROOT, TEST_RESULTS_DIR } from './paths';

interface WorkerFixtures {
  /** This worker's stub of Lichess and Chess.com. */
  externalServices: ExternalServices;
  /** This worker's chessbook server (own port, own SQLite file). */
  chessbook: ChessbookServer;
  /**
   * A spec that sets this (`test.use`) gets workers, so servers, no other spec shares. For flows that need a database
   * without synced games, which `ChessbookApi.reset` cannot remove.
   */
  serverGroup: string;
}

interface TestFixtures {
  /** Setup through the HTTP API, see `ChessbookApi`. */
  api: ChessbookApi;
  /** Whether the test starts onboarded (default) or as a first-time user. */
  onboarded: boolean;
  /** Console errors the test expects (matched against the message). */
  consoleErrorAllowlist: RegExp[];
  resetState: void;
  guards: void;
}

/**
 * Specs import `test`/`expect` from here. Each test starts from a reset server (see `ChessbookApi.reset`) and fails
 * on an uncaught page error, an unexpected `console.error`, a browser request leaving 127.0.0.1, or a request the
 * external-services stub has no route for.
 */
export const test = base.extend<TestFixtures, WorkerFixtures>({
  externalServices: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const stub = await startExternalServices();
      await use(stub);
      await stub.close();
      expect(stub.unexpected, 'requests the external-services stub had no route for').toEqual([]);
    },
    { scope: 'worker' },
  ],
  serverGroup: ['shared', { scope: 'worker', option: true }],
  chessbook: [
    async ({ externalServices }, use, workerInfo) => {
      const server = await startChessbookServer({
        serviceEnv: externalServices.serviceEnv(),
        logFile: join(TEST_RESULTS_DIR, `server-w${workerInfo.workerIndex}.log`),
        // the real WASM engine analyses synced games in the background: keep it quick
        extraEnv: { ANALYSIS_DEPTH: '8', CLAUDE_PATH: join(REPO_ROOT, 'smoke-tests/stubs/claude') },
      });
      await use(server);
      await server.stop();
    },
    { scope: 'worker' },
  ],
  baseURL: async ({ chessbook }, use) => use(chessbook.url),
  api: async ({ request }, use) => use(new ChessbookApi(request)),
  onboarded: [true, { option: true }],
  consoleErrorAllowlist: [[], { option: true }],
  resetState: [
    async ({ api, onboarded }, use) => {
      await api.reset({ onboarded });
      await use();
    },
    { auto: true },
  ],
  guards: [
    async ({ page, externalServices, consoleErrorAllowlist }, use) => {
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      const leaked: string[] = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const text = message.text();
        if (!consoleErrorAllowlist.some((pattern) => pattern.test(text))) consoleErrors.push(text);
      });
      await page.route(
        (url) => url.hostname !== '127.0.0.1' && url.protocol !== 'data:' && url.protocol !== 'blob:',
        async (route) => {
          leaked.push(route.request().url());
          await route.abort('blockedbyclient');
        },
      );
      const unexpectedBefore = externalServices.unexpected.length;
      await use();
      externalServices.resetOverrides();
      expect(pageErrors, 'uncaught page errors').toEqual([]);
      expect(consoleErrors, 'console errors').toEqual([]);
      expect(leaked, 'browser requests outside 127.0.0.1').toEqual([]);
      expect(
        externalServices.unexpected.slice(unexpectedBefore),
        'server requests the external-services stub had no route for',
      ).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** A repertoire name no other test uses. */
export function uniqueName(prefix: string): string {
  return `${prefix} ${Math.random().toString(36).slice(2, 7)}`;
}
