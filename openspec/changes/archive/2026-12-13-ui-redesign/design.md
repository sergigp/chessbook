# Design

## Review

- Regroups the web app into a 4-item sidebar (Home, Openings, My games, Settings) and restyles every screen to
  `design-reference/*.dc.html`; e.g. opening `/repertoires/r1/build?line=e2e4` now lands on `/openings/r1/build?line=e2e4`
  under the Openings header (switcher + Overview · Build · Practice · Tree), no top bar, no breadcrumb, no banner.
- Nested `/openings/:id/<tab>` and `/games/{,train,:gameId}` URLs with client-side redirects from every old URL, not
  server redirects (the server only serves `index.html`; one pure `legacyUrl` mapping keeps all of them in one place).
- My games lists every synced game through a new `GET /api/games`, not the review list: one item schema carries the
  moves (UCI + SAN) and `offBook`, so the table, Home and the game page share one cached query and need no per-game
  endpoint.
- "Review" opens `/games/:gameId` (board at the point it left the book, arrows, Practice / Build from here), not an
  inline row; model games are not repeated there (the builder at the same line shows them).
- Line-scoped practice: optional `line` on `POST /api/practice/sessions` filters the queue to my moves on the line and
  below it; with `all` it queues every one of them, due or not (asked for in planning), without `all` the due ones.
- Theme moves to Settings (Dark / Light, no "System": the setting has no such value); Sound stays as a row there.
- Repertoire settings and import stay per-repertoire pages linked from the overview (not a 5th tab, not global
  Settings); they render under the Openings header with no tab marked.
- New public types: `OffBook`, `GameListItem` (domain package), `GameLister` (server), `QueueOptions`; changed:
  `StartPracticeRequest` (+`line`), `buildQueue`, `GamesRouterDeps`.
- Storage: none. Public API: `GET /api/games` added; `POST /api/practice/sessions` accepts `line`.
- Out of scope: removing `GET /api/games/review` and `/performance` (kept, unused by the UI), a "System" theme, last
  sync time ("synced 2 h ago" is not stored, so the header shows the game count instead), mobile-specific layouts
  beyond the stacked sidebar.
- Assumptions: Practice lives only under Openings, Home links to it; Openings badge = total due (60 s, "99+");
  "Add the 42 fixes to review" reads "Review the 42 fixes" (mistakes are already due after sync, nothing is added);
  off-book wording is the table's on Home too; game-filter chip counts ignore the side chip; onboarding keeps its
  flow; the brand change is UI-only (README, image name `chessbook-local` unchanged).
- Spec deltas are written against the specs as they stand once the completed changes `light-theme`,
  `like-being-able-set-up`, `want-able-visualize-repertoire-as` and `sadfqfqwef` are archived: archive those first.
- Risks: the diff touches every screen test and smoke spec (large review); route ranking (`/openings/practice` vs
  `/openings/:id`, `/games/train` vs `/games/:gameId`) relies on React Router preferring static segments.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the
  prose below.

## Diagrams

Colours: green = new, yellow = changed, red = removed, plain = unchanged.

```mermaid
---
title: Server types of the change
---
classDiagram
  class GameListItem {
    gameId, source, url, playedAt, mySide
    opponent, opponentRating?, result
    openingName?, moves, sanMoves, offBook?
  }
  class OffBook {
    kind: mistake | gap | left | in-book
    repertoireId, ply?, expectedUci?, expectedSan?
  }
  class GameLister {
    list() GameListItem[]
  }
  class GamesRouterDeps
  class GameRepository
  class StartPracticeRequest {
    repertoireId?, mode?, all?, line?
  }
  class QueueOptions {
    limit, moveIds?, includeNotDue?
  }
  class PracticeSessionStarter
  GameListItem --> OffBook
  GameLister --> GameListItem
  GameLister --> GameRepository
  GamesRouterDeps --> GameLister
  PracticeSessionStarter --> StartPracticeRequest
  PracticeSessionStarter --> QueueOptions
  class GameListItem:::new
  class OffBook:::new
  class GameLister:::new
  class QueueOptions:::new
  class GamesRouterDeps:::changed
  class StartPracticeRequest:::changed
  class PracticeSessionStarter:::changed
  classDef new fill:#d4f5d4,stroke:#2e7d32,color:#000
  classDef changed fill:#fff1c2,stroke:#b58900,color:#000
  classDef removed fill:#f8d4d4,stroke:#c62828,stroke-dasharray:4,color:#000
```

## Types & Signatures

```ts
// packages/domain/src/games/off-book.ts
/** Where a game left the repertoire that matched it best; `ply` indexes the game's moves. */
export const OffBook = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('mistake'),
    repertoireId: RepertoireId,
    ply: z.number().int().min(0),
    expectedUci: Uci,
    expectedSan: San,
  }),
  z.object({ kind: z.literal('gap'), repertoireId: RepertoireId, ply: z.number().int().min(0) }),
  /** left without a mistake or a needed gap (my turn with no saved move, or a rare opponent move) */
  z.object({ kind: z.literal('left'), repertoireId: RepertoireId, ply: z.number().int().min(0) }),
  z.object({ kind: z.literal('in-book'), repertoireId: RepertoireId }),
]);
export type OffBook = z.infer<typeof OffBook>;
```

```ts
// packages/domain/src/games/game-list-item.ts
export const GameListItem = z.object({
  gameId: z.string(),
  source: GameSourceName,
  url: z.string(),
  playedAt: z.iso.datetime(),
  mySide: Side,
  opponent: z.string(),
  opponentRating: z.number().int().optional(),
  result: z.enum(['win', 'loss', 'draw']),
  openingName: z.string().optional(),
  /** every move of the game (not `Line`: games can exceed its 200-ply cap) */
  moves: z.array(Uci),
  sanMoves: z.array(San),
  /** absent when no repertoire of my side reviewed the game */
  offBook: OffBook.optional(),
});
export type GameListItem = z.infer<typeof GameListItem>;
```

```ts
// apps/server/src/domain/games/game-review.ts
/** The stored review as the list shows it; undefined when the game has no review. */
export function offBookOf(review: GameReview | undefined, plies: readonly PlayedMove[]): OffBook | undefined;
```

```ts
// apps/server/src/domain/services/game-lister.ts
export interface GameLister {
  /** Every stored game of the configured usernames, newest first, with where it left its repertoire. */
  list(): Promise<GameListItem[]>;
}
export function createGameLister(deps: {
  readonly games: GameRepository;
  readonly settings: SettingsRepository;
  readonly openingBook: OpeningBook;
}): GameLister;
```

```ts
// apps/server/src/application/http/games.ts
export interface GamesRouterDeps {
  readonly synchronizer: GameSynchronizer;
  readonly reviewer: GameReviewer;
  readonly lister: GameLister; // new: GET /api/games
  readonly performance: GamePerformanceReporter;
  readonly ratings: GameRatingsDetector;
  readonly importer: GameRepertoireImporter;
}
```

```ts
// apps/server/src/domain/practice/line-scope.ts
/** Ids of my enabled moves played along `line` or reachable from the position it reaches through the graph. */
export function lineMoveIds(graph: PracticeGraph, line: Line): ReadonlySet<string>;
```

```ts
// apps/server/src/domain/practice/practice-engine.ts
export interface QueueOptions {
  /** cap on queued moves; undefined = no cap */
  readonly limit: number | undefined;
  /** only these own moves (line-scoped session); undefined = every own move */
  readonly moveIds?: ReadonlySet<string> | undefined;
  /** queue moves that are not due yet too */
  readonly includeNotDue?: boolean | undefined;
}
export function buildQueue(
  graphs: readonly PracticeGraph[],
  cards: ReadonlyMap<string, SrsCard>,
  now: Date,
  options: QueueOptions,
): PendingCard[];
```

```ts
// apps/server/src/domain/services/practice-session-starter.ts
export interface StartPracticeRequest {
  readonly repertoireId?: RepertoireId | undefined;
  readonly mode?: PracticeMode | undefined;
  readonly all?: boolean | undefined;
  /** only my moves on this line and below it; with `all`, due or not */
  readonly line?: Line | undefined;
}
```

```ts
// apps/web/src/routes.ts
export interface PracticeOptions {
  readonly mode?: string | undefined;
  readonly all?: boolean | undefined;
  readonly line?: Line | undefined;
}
export const routes: {
  home(): string;
  onboarding(): string;
  openings(): string;
  /** `/openings/practice?mode=&all=` across every repertoire */
  openingsPractice(options?: Omit<PracticeOptions, 'line'>): string;
  repertoire(id: string): string;
  build(id: string, line?: Line): string;
  practice(id: string, options?: PracticeOptions): string;
  tree(id: string, line?: Line): string;
  repertoireSettings(id: string): string;
  importInto(id: string): string;
  games(filter?: GameFilter): string;
  train(): string;
  game(gameId: string): string;
  settings(): string;
  boardDemo(): string;
};
```

```ts
// apps/web/src/lib/legacy-url.ts
/** New URL of an old-layout URL (`/repertoires/…`, `/tree`, `/practice`, `/train`), other query params kept. */
export function legacyUrl(pathname: string, search: string): string;
```

```ts
// apps/web/src/lib/openings-section.ts
export type OpeningsSection = 'overview' | 'build' | 'practice' | 'tree' | 'settings' | 'import';
/** Where picking repertoire `id` in the switcher goes from `section`. */
export function switchRepertoireTarget(section: OpeningsSection, id: string): string;
```

```ts
// apps/web/src/lib/opening-review.ts  (replaces lib/practice-hero.ts)
export type OpeningReview =
  | { readonly kind: 'due'; readonly due: number; readonly white: number; readonly black: number }
  | { readonly kind: 'caught-up'; readonly nextDue: string }
  | { readonly kind: 'empty' };
export function openingReview(
  repertoires: readonly RepertoireSummary[],
  overview: PracticeOverview | undefined,
  now: Date,
): OpeningReview;
```

```ts
// apps/web/src/lib/today-line.ts
/** "Daily goal reached · 3-day streak" / "4 of 10 moves practised today · 0-day streak" */
export function todayLine(overview: PracticeOverview | undefined): string;
```

```ts
// apps/web/src/lib/off-book.ts
/** "You played 2…e6, repertoire says g6", "Opponent played 2…Bf5, no answer saved", "Left book at 3.Nf3",
 * "Stayed in book", "No White repertoire". */
export function offBookText(game: GameListItem): string;
```

```ts
// apps/web/src/lib/game-filter.ts
export const GameKindFilter = z.enum(['mistake', 'gap']);
export type GameKindFilter = z.infer<typeof GameKindFilter>;
export interface GameFilter {
  readonly kind?: GameKindFilter | undefined;
  readonly side?: Side | undefined;
}
export interface GameCounts {
  readonly all: number;
  readonly mistake: number;
  readonly gap: number;
}
/** `filter` and `side` query params; unknown values are ignored. */
export function parseGameFilter(params: URLSearchParams): GameFilter;
export function filterGames(games: readonly GameListItem[], filter: GameFilter): GameListItem[];
export function countGames(games: readonly GameListItem[]): GameCounts;
```

```ts
// apps/web/src/lib/game-view.ts
export interface GameArrow {
  readonly from: string;
  readonly to: string;
  readonly tone: 'played' | 'expected';
}
export interface GameView {
  /** plies shown on the board when the page opens */
  readonly startPly: number;
  readonly arrows: readonly GameArrow[];
  readonly repertoireId?: string | undefined;
  /** mistake: the moves before my deviating move */
  readonly practiceLine?: Line | undefined;
  /** gap: the moves up to and including the opponent's unanswered move */
  readonly buildLine?: Line | undefined;
}
export function gameView(game: GameListItem): GameView;
```

```ts
// apps/web/src/lib/tree-move-summary.ts
export interface TreeMoveSummary {
  /** "3.Bf4 · learning · reached in 27% of games" */
  readonly heading: string;
  /** own move: "6 replies covered, 1 without an answer" */
  readonly replies?: string | undefined;
  /** a move of mine is on the path or below the selected node */
  readonly canPractise: boolean;
}
/** `path` runs from the first move to the selected node. */
export function treeMoveSummary(path: readonly TreeNode[]): TreeMoveSummary;
```

## Call Stack

List every game (server):

```
GET /api/games → gamesRouter (application/http/games.ts)
  → lister.list()                                    (domain/services/game-lister.ts)
    → settingsOrDefaults(settings.get())
    → games.list() → filter isMyGame(game, settings)
    → per game: plies = pliesOf(game.pgn)
                offBook = offBookOf(game.review, plies)  (expectedSan via playUci(epdBefore, expectedUci))
                openingName = openingBook.nameAlong(plies.map(epdAfter))
                opponent/result via opponentOf, myOutcome
  → c.json(items, 200)
```

Line-scoped session (server):

```
POST /api/practice/sessions {repertoireId?, mode?, all?, line?}
  → StartSessionRequest (line: Line refined legal with playLine → else 400)
  → starter.start(request)                           (domain/services/practice-session-starter.ts)
    → scopes.load(repertoireId)
    → moveIds = line ? union(scope.graphs.map(g => lineMoveIds(g, line))) : undefined
    → buildQueue(graphs, cards, now, {
        limit: all ? undefined : remainingGoal(...),
        moveIds,
        includeNotDue: line !== undefined && all === true })
    → startPractice(...) → settle → sessions.insert → practiceStepOf
```

Shell and redirects (web):

```
appRoutes (app-routes.tsx)
  AppLayout (components/app-layout.tsx) = Sidebar (components/sidebar.tsx) + <Outlet/>
    /                      → HomeScreen
    /openings              → OpeningsLandingScreen → <Navigate replace to={routes.repertoire(first.id)}/>
    /openings/practice     → PracticeScreen (no repertoire)
    OpeningsLayout (components/openings/openings-layout.tsx: switcher, "+", tabs, <Outlet/>)
      /openings/:id        → RepertoireOverviewScreen
      /openings/:id/build  → BuilderScreen
      /openings/:id/practice → PracticeScreen
      /openings/:id/tree   → TreeScreen
      /openings/:id/settings → RepertoireSettingsScreen
      /openings/:id/import → ImportScreen
    GamesLayout (components/games/games-layout.tsx: accounts, Sync now, tabs Games · Train, <Outlet/>)
      /games               → GamesScreen
      /games/train         → TrainScreen
    /games/:gameId         → GameScreen
    /settings, /onboarding, /dev/board
    /repertoires/*, /tree, /practice, /train → LegacyRedirectScreen
        → <Navigate replace to={legacyUrl(location.pathname, location.search)}/>
```

Switch repertoire (web):

```
RepertoireSwitcher link for b1 → to = switchRepertoireTarget(section, 'b1')
  section from the matched child route of OpeningsLayout
```

Home (web):

```
HomeScreen
  usePracticeOverview, useRepertoires, useTrainOverview, useGames, useSettings
  → todayLine(overview)
  → openingReview(repertoires, overview, now) → OpeningReviewCard
  → countGames(games) + trainOverview → TrainCard (links routes.games({kind}), routes.train())
  → sortRepertoires(repertoires) → RepertoireRows
  → games.slice(0, 4) + offBookText → RecentGames (links routes.game(gameId))
```

My games and game page (web):

```
GamesScreen
  parseGameFilter(searchParams) → filterGames(useGames().data, filter) → GamesTable (20 per page, Show more)
  chips → setSearchParams(routes.games(next) query, replace)
  row "Review" → <Link to={routes.game(id)} state={{ from: location.pathname + location.search }}>
GameScreen (/games/:gameId)
  useGames().data.find(gameId) → gameView(game)
  → Chessboard(epd at startPly, arrows) + MoveList(sanMoves, jump) + links:
     practiceLine → routes.practice(repertoireId, { all: true, line })
     buildLine    → routes.build(repertoireId, line)
  back → state.from (parsed with Zod) ?? routes.games()
useSyncGamesWithToast → onSuccess invalidates gameKeys.list, review, performance, train overview, practice overview
```

Tree selected move (web):

```
TreeScreen (/openings/:id/tree?line=)
  findTreeNode path → treeMoveSummary(path)
  → SelectedMovePanel: heading, replies,
     "Practice line" (canPractise) → routes.practice(id, { all: true, line })
     "Build from here" → routes.build(id, line), "Trim branch…" (existing dialog)
```

## Test Plan

### 1. Through the entry point

**List every synced game** — `apps/server/src/application/http/games.test.ts`
- `it('should list every game of the configured usernames newest first')`: mistake, gap, in-book and unreviewed games
  all listed in `playedAt` order; whole items.
- `it('should describe a mistake game with where it left the repertoire')`: `offBook` mistake with ply, expected UCI
  and SAN; `moves`, `sanMoves`, opponent, rating, result, opening name.
- `it('should describe a gap game with the opponent move it met')`: `offBook` `{kind: gap, repertoireId, ply}`.
- `it('should describe a game that left the repertoire without a mistake or gap')`: review `none` with ply → `left`.
- `it('should describe a game that stayed in the repertoire')`: review `none` without ply → `in-book`.
- `it('should list a game no repertoire reviewed without where it left')`: no `offBook`.
- `it('should ignore games of a previous username in the game list')`.
- `it('should list no games if none is stored')`.

**Practise one line** — `apps/server/src/application/http/practice.test.ts`
- `it('should practise every move of a line with all')`: `1.e4 e5 2.Nf3` / `1.e4 c5 2.Nc3`, all due later, line
  `e2e4,e7e5` → prompts 1.e4 then 2.Nf3, never 2.Nc3.
- `it('should practise only the due moves of a line')`: only 2.Nf3 and 2.Nc3 due → prompts 2.Nf3 only.
- `it('should finish at once if the line is not in the repertoire')`: `done`, practiced 0.
- `it('should fail to start if the line is illegal')`: 400, no session stored.

**Route table and old URLs** — `apps/web/src/app.test.tsx`
- `it('should redirect an old builder URL keeping its line')`.
- `it('should redirect an old tree URL to the repertoire tree')`.
- `it('should redirect an old practice URL to the repertoire practice')`.
- `it('should redirect an old practice URL without repertoire to the review of every repertoire')`.
- `it('should redirect the old train URL to the Train tab')`.
- `it('should show a not found page inside the shell')` (existing, adapted).

**Sidebar** — `apps/web/src/app.test.tsx`
- `it('should mark the current section in the sidebar')`: `/openings/<id>/tree` → Openings current, Home not.
- `it('should open each section from the sidebar')`: Home, Openings, My games, Settings.
- `it('should show the number of due moves next to Openings')`.
- `it('should cap the due count shown next to Openings')`.
- `it('should name the app chessbook')`: wordmark text and `document.title`.
- `it('should show the saved light theme')` (existing, kept: no theme button in the shell).

**Openings header and landing** — `apps/web/src/components/openings/openings-layout.test.tsx` (via `renderApp`)
- `it('should open the first White repertoire from the openings landing')`.
- `it('should offer to add a repertoire if there are none')`.
- `it('should create a repertoire from the header and open its builder')`: POST body, URL `/openings/id-1/build`.
- `it('should switch repertoire keeping the section')`.
- `it('should open the overview when switching from settings')`.
- `it('should show the due count on the Practice tab and mark the current tab')`.

**Openings overview** — `apps/web/src/screens/repertoire-overview-screen.test.tsx` (from `repertoire-screen.test.tsx`)
- `it('should show coverage, mastery and saved moves')`: percentages, coverage note, saved count.
- `it('should open the builder at the biggest gap')`.
- `it('should practise the due moves or all of them if none is due')`.
- `it('should list the biggest gaps with a link to fill each')`.
- `it('should open autofill for all gaps')`.
- `it('should show the repertoire quality')`.
- `it('should link to import and repertoire settings')`.
- `it('should say the repertoire was not found')` (existing).
- `it('should poll while the repertoire is updating')` (existing).

**Repertoire settings selects** — `apps/web/src/screens/repertoire-settings-screen.test.tsx` (split from
`repertoire-screen.test.tsx`; name, export, danger-zone tests move over with new URLs)
- `it('should save an own coverage depth from the select')`.
- `it('should reset the coverage depth to the global setting')`.
- `it('should select the own preset if it equals the global setting')`.
- `it('should override and reset the line depth')`.

**Tree** — `apps/web/src/screens/tree-screen.test.tsx` (picker tests removed, trim tests on new URLs)
- `it('should show one status dot per own move and needs an answer for gaps')`.
- `it('should describe a selected own move with its replies')`.
- `it('should describe a selected opponent move')`.
- `it('should link the selected move to practise its line and build from it')`.
- `it('should not offer to practise a line without moves of mine')`.

**Builder** — `apps/web/src/screens/builder-screen.test.tsx`
- `it('should return to the overview on Escape')` (existing, new URL).
- `it('should not show a mode banner')`.

**Practice** — `apps/web/src/screens/practice-screen.test.tsx`
- `it('should start a session on a line from the URL')`: POST body `{repertoireId, all: true, line, mode}`.
- `it('should practise every repertoire from the openings review URL')`.
- `it('should return to the overview when leaving a repertoire session')`.
- `it('should return home when leaving the review of every repertoire')`.
- `it('should not show a mode banner')`.

**My games table** — `apps/web/src/screens/games-screen.test.tsx` (rewritten)
- `it('should list every game with where it went off-book')`.
- `it('should filter games by kind and side from the URL')`.
- `it('should change the filters with the chips and keep them in the URL')`.
- `it('should say no game matches the filters')`.
- `it('should show twenty games then more')`.
- `it('should link to review the fixes')`.
- `it('should open a game page from its row')`.
- `it('should invite to connect accounts')` (existing).
- `it('should sync games and show the new ones')`: toast and refreshed table.

**Game page** — `apps/web/src/screens/game-screen.test.tsx`
- `it('should show a mistake before it is played with both arrows')`.
- `it('should link a mistake to practise its line')`.
- `it('should show a gap after the opponent move and build from there')`.
- `it('should show the final position of a game that stayed in book')`.
- `it('should go back to the list with its filters')`.
- `it('should say the game was not found')`.

**Train tab** — `apps/web/src/screens/train-screen.test.tsx`
- `it('should show the train overview under the My games tabs')` (existing overview test, new URL).
- `it('should link to the Games tab if there are no games')`.

**Home today** — `apps/web/src/screens/home-screen.test.tsx`
- `it('should show the goal and streak of today')`.
- `it('should split the due moves between White and Black openings')`: "93 moves due", 54 / 39, "Review 93 moves" →
  `/openings/practice`.
- `it('should say all caught up with the next review')`.
- `it('should invite a user without moves to build their first lines')` (existing, adapted).
- `it('should show the positions to train and the games that left the repertoire')`: counts and links
  `/games?filter=mistake`, `/games?filter=gap`, `/games/train`.
- `it('should invite to connect an account to train from games')`.
- `it('should list the repertoires with coverage, mastery and due moves')`.
- `it('should list the four most recent games')`: 5 games seeded → 4 rows, each linking to `/games/<id>`.
- `it('should send first-time users to onboarding')` (existing).

**Settings** — `apps/web/src/screens/settings-screen.test.tsx`
- `it('should show the settings groups in order')`.
- `it('should save a coverage depth from the select')`.
- `it('should show a custom coverage depth as a disabled selected option')`.
- `it('should save a line depth from the select')`.
- `it('should switch the theme from settings')` (from `app.test.tsx`).
- `it('should restore the theme if saving it fails')` (from `app.test.tsx`).

**Onboarding** — `apps/web/src/screens/onboarding-screen.test.tsx`
- `it('should show the step as an eyebrow')`: "Getting started · Step 1 of 2", no breadcrumb.

### 3. Below the entry point

- `apps/web/src/lib/legacy-url.test.ts` (supports Route table and old URLs): `should map each old repertoire page`,
  `should map the tree with and without a repertoire`, `should map practice with and without a repertoire keeping its
  options`, `should map train`.
- `apps/web/src/lib/openings-section.test.ts` (Openings header): `should keep the section when switching`,
  `should open the overview from settings and import`.
- `apps/web/src/lib/opening-review.test.ts` (Home today): `should split due moves by side`, `should be caught up with
  the next due time`, `should be empty without saved moves`.
- `apps/web/src/lib/today-line.test.ts` (Home today): `should say the goal is reached`, `should count moves practised
  today`, `should use the defaults without an overview`.
- `apps/web/src/lib/off-book.test.ts` (My games table, Home): `should describe a mistake`, `a gap`, `a left game`,
  `a game in book`, `a game without repertoire`, `should number Black moves with an ellipsis`.
- `apps/web/src/lib/game-filter.test.ts` (My games table): `should parse the filter and side`, `should ignore unknown
  values`, `should combine kind and side`, `should count kinds over every game`.
- `apps/web/src/lib/game-view.test.ts` (Game page): `should start before a mistake with both arrows`, `should start
  after a gap with a build line`, `should start at the end of a game in book`.
- `apps/web/src/lib/tree-move-summary.test.ts` (Tree): `should describe an own move with its replies`, `should
  describe a gap`, `should describe an answered opponent move`, `should leave out the incidence if unknown`, `should
  not offer practice without moves of mine`.
- `apps/web/src/routes.test.ts` (Route table): `should build every route` with the URLs of the spec scenarios.

### 4. End to end

New or renamed tests, then existing tests whose flow moves to the new URLs and navigation (same name unless shown):

- `smoke-tests/specs/navigation.spec.ts`: `test('should move between the four sections from the sidebar and land old
  URLs on the new ones')` (new).
- `smoke-tests/specs/tree.spec.ts`: `test('should practise a line selected in the tree')` (new): select `2.Nf3`,
  "Practice line" opens `/openings/<id>/practice?all=true&line=…` and the first prompt is `1.e4`.
- `smoke-tests/specs/games.spec.ts`: `test('should sync games, filter those that left the repertoire and review one')`
  (renamed): sync, "Left repertoire" chip, "Review" opens the game page with "You played Bb5, repertoire says Bc4"
  and "Open on Lichess".
- `smoke-tests/specs/repertoire.spec.ts`: `test('should create a repertoire from the openings header, rename it and
  set its own coverage depth')` (renamed), `should delete a repertoire`, `should autofill the gaps of a repertoire and
  remove the autofilled moves` ("Autofill all gaps" on the overview).
- `smoke-tests/specs/practice.spec.ts`: `should practice the due moves of a line and show the summary` (started from
  "Review N moves" on Home, `/openings/practice`).
- `smoke-tests/specs/settings.spec.ts`: `should keep settings across a reload` (depth selects),
  `test('should keep the theme chosen in settings across a reload')` (renamed), `should export a repertoire as a PGN
  download`.
- `smoke-tests/specs/tree.spec.ts`: `should trim a branch from the tree and rebuild it` (Openings › Tree tab).
- `smoke-tests/specs/train.spec.ts`: `should train a position from my synced games` (My games › Train).
- `smoke-tests/specs/builder.spec.ts`: `should build a line from explorer candidates and the board, then browse it`,
  `should end a winning line and explain the position`.
- `smoke-tests/specs/import.spec.ts`, `onboarding.spec.ts`, `model-games.spec.ts`: their one test each.
