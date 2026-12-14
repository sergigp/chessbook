import type { Line } from '@chessbook/domain/chess/line';
import type { GameFilter } from './lib/game-filter';
import type { GameTab } from './lib/game-tab';

/** The route patterns of the route table; a screen reads its params by these names. */
export const paths = {
  home: '/',
  onboarding: '/onboarding',
  openings: '/openings',
  openingsPractice: '/openings/practice',
  repertoire: '/openings/:id',
  build: '/openings/:id/build',
  practice: '/openings/:id/practice',
  tree: '/openings/:id/tree',
  repertoireSettings: '/openings/:id/settings',
  importInto: '/openings/:id/import',
  games: '/games',
  train: '/games/train',
  game: '/games/:gameId',
  settings: '/settings',
  boardDemo: '/dev/board',
} as const;

/** URL patterns of the old layout, each redirected to its new URL. */
export const legacyPaths = [
  '/repertoires/:id',
  '/repertoires/:id/build',
  '/repertoires/:id/browse',
  '/repertoires/:id/settings',
  '/repertoires/:id/import',
  '/tree',
  '/practice',
  '/train',
] as const;

/** Options of a practice session in its URL. */
export interface PracticeOptions {
  readonly mode?: string | undefined;
  readonly all?: boolean | undefined;
  readonly line?: Line | undefined;
}

/** Every URL in the app is built here. */
export const routes = {
  home: () => paths.home,
  onboarding: () => paths.onboarding,
  openings: () => paths.openings,
  /** `/openings/practice?mode=&all=` across every repertoire */
  openingsPractice: (options: Omit<PracticeOptions, 'line'> = {}) =>
    withQuery(paths.openingsPractice, practiceQuery(options)),
  repertoire: (id: string) => withId(paths.repertoire, id),
  build: (id: string, line: Line = []) => withQuery(withId(paths.build, id), lineQuery(line)),
  practice: (id: string, options: PracticeOptions = {}) =>
    withQuery(withId(paths.practice, id), practiceQuery(options)),
  tree: (id: string, line: Line = []) => withQuery(withId(paths.tree, id), lineQuery(line)),
  repertoireSettings: (id: string) => withId(paths.repertoireSettings, id),
  importInto: (id: string) => withId(paths.importInto, id),
  games: ({ kind, side }: GameFilter = {}) =>
    withQuery(paths.games, [...(kind ? [`filter=${kind}`] : []), ...(side ? [`side=${side}`] : [])]),
  train: () => paths.train,
  game: (gameId: string, { tab }: { readonly tab?: GameTab } = {}) =>
    withQuery(paths.game.replace(':gameId', encodeURIComponent(gameId)), tab ? [`tab=${tab}`] : []),
  settings: () => paths.settings,
  boardDemo: () => paths.boardDemo,
};

function withId(pattern: string, id: string): string {
  return pattern.replace(':id', encodeURIComponent(id));
}

function withQuery(path: string, params: readonly string[]): string {
  return params.length ? `${path}?${params.join('&')}` : path;
}

function lineQuery(line: Line): string[] {
  return line.length ? [`line=${line.join(',')}`] : [];
}

function practiceQuery({ mode, all, line = [] }: PracticeOptions): string[] {
  return [
    ...(mode === undefined ? [] : [`mode=${encodeURIComponent(mode)}`]),
    ...(all === undefined ? [] : [`all=${String(all)}`]),
    ...lineQuery(line),
  ];
}
