import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DATABASE_PATH,
  DEFAULT_ENGINE_CONFIG,
  DEFAULT_WEB_DIST_DIR,
  parseServerConfig,
  type ServerConfig,
} from './server-config';

describe('server config', () => {
  it('should default every setting', () => {
    expect(parseServerConfig({})).toEqual(defaultConfig());
  });

  it('should treat empty variables as unset', () => {
    const env = { PORT: '', HOST: '', DATABASE_PATH: '', LICHESS_TOKEN: '', STOCKFISH_PATH: '', LICHESS_API_URL: '' };

    expect(parseServerConfig(env)).toEqual(defaultConfig());
  });

  it('should read every variable', () => {
    const env = {
      PORT: '0',
      HOST: '0.0.0.0',
      DATABASE_PATH: '/tmp/chessbook.sqlite',
      WEB_DIST_DIR: '/srv/web',
      LICHESS_TOKEN: 'token',
      CHESSCOM_USERNAME: 'hero',
      LICHESS_USERNAME: 'villain',
      STOCKFISH_PATH: '/usr/bin/stockfish',
      ANALYSIS_DEPTH: '18',
      ENGINE_WORKERS: '2',
      ENGINE_THREADS: '4',
      CLAUDE_PATH: '/opt/claude',
      COACH_MODEL: 'sonnet',
      LICHESS_EXPLORER_URL: 'http://127.0.0.1:9001',
      LICHESS_API_URL: 'http://127.0.0.1:9002/',
      CHESSCOM_API_URL: 'https://chesscom.test/base//',
    };

    expect(parseServerConfig(env)).toEqual({
      port: 0,
      host: '0.0.0.0',
      databasePath: '/tmp/chessbook.sqlite',
      webDistDir: '/srv/web',
      lichessToken: 'token',
      chesscomUsername: 'hero',
      lichessUsername: 'villain',
      stockfishPath: '/usr/bin/stockfish',
      engine: { depth: 18, workers: 2, threads: 4 },
      coach: { claudePath: '/opt/claude', model: 'sonnet' },
      urls: {
        lichessExplorer: 'http://127.0.0.1:9001',
        lichessApi: 'http://127.0.0.1:9002',
        chesscomApi: 'https://chesscom.test/base',
      },
    });
  });

  it('should ignore unrelated variables', () => {
    expect(parseServerConfig({ PATH: '/usr/bin', HOME: '/home/hero' })).toEqual(defaultConfig());
  });

  it('should fail if the port is not a number', () => {
    expect(() => parseServerConfig({ PORT: 'http' })).toThrow('Invalid environment: PORT must be a port number');
  });

  it('should fail if the port is out of range', () => {
    expect(() => parseServerConfig({ PORT: '65536' })).toThrow('Invalid environment: PORT must be a port number');
  });

  it('should fail if an engine setting is out of range', () => {
    expect(() => parseServerConfig({ ANALYSIS_DEPTH: '0', ENGINE_WORKERS: 'two' })).toThrow(
      'Invalid environment: ANALYSIS_DEPTH must be a whole number from 1 to 30; ENGINE_WORKERS must be a whole number from 1 to 8',
    );
  });

  it('should fail if a service URL is not an http URL', () => {
    expect(() =>
      parseServerConfig({ LICHESS_EXPLORER_URL: 'explorer.local', CHESSCOM_API_URL: 'ftp://x.test' }),
    ).toThrow(
      'Invalid environment: LICHESS_EXPLORER_URL must be an http(s) URL; CHESSCOM_API_URL must be an http(s) URL',
    );
  });
});

function defaultConfig(): ServerConfig {
  return {
    port: 4317,
    host: '127.0.0.1',
    databasePath: DEFAULT_DATABASE_PATH,
    webDistDir: DEFAULT_WEB_DIST_DIR,
    lichessToken: undefined,
    chesscomUsername: undefined,
    lichessUsername: undefined,
    stockfishPath: undefined,
    engine: DEFAULT_ENGINE_CONFIG,
    coach: { claudePath: 'claude', model: undefined },
    urls: {
      lichessExplorer: 'https://explorer.lichess.ovh',
      lichessApi: 'https://lichess.org',
      chesscomApi: 'https://api.chess.com',
    },
  };
}
