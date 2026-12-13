# Tasks

Design reference: `design-reference/*.dc.html` in this change (one file per screen, inline styles). Use the tokens of
`apps/web/src/theme.css` (no one-off colours); keep the dark theme, amber accent, Inter + Jost and board colours. Every
web test moves to the new URLs as its screen moves; a test listed below as "(existing)" keeps its behaviour.

## Walking skeleton

- [x] Create every type and signature of `## Types & Signatures` in the files it names, additively: `OffBook` and
  `GameListItem` schemas (domain package); `offBookOf` returning `undefined`; `GameLister` + `createGameLister`
  returning `[]`, wired in `apps/server/src/app-composition.ts` and the test app, with `.get('/', …)` on the games
  router; `QueueOptions` and the new `buildQueue(…, options)` signature (existing callers pass `{ limit }`, same
  behaviour); `line` on `StartPracticeRequest` and the request schema (ignored); `lineMoveIds` returning an empty set;
  web `getGames()` in `api/games.ts` and `useGames()` + `gameKeys.list` in `queries/games.ts`; `line` on the web
  `StartPracticeRequest`; the web
  `lib/` functions with fixed return values (`legacyUrl` → `'/'`, `openingReview` → `{ kind: 'empty' }`, `todayLine`
  → `''`, `offBookText` → `''`, `parseGameFilter` → `{}`, `filterGames` → its input, `countGames` → zeros, `gameView`
  → `{ startPly: 0, arrows: [] }`, `treeMoveSummary` → `{ heading: '', canPractise: false }`,
  `switchRepertoireTarget` → `'/'`); an `aGameListItem()` builder in `apps/web/src/test-support/factories.ts` with a
  default for every field. `routes.ts` is left to the "Route table and old URLs" task: its builders keep their names
  with new URLs and parameters, so they cannot sit next to the old ones. Done when `pnpm check` passes.

## Behaviour

- [x] List every synced game (`GET /api/games`): `should list every game of the configured usernames newest first`,
  `should describe a mistake game with where it left the repertoire`, `should describe a gap game with the opponent
  move it met`, `should describe a game that left the repertoire without a mistake or gap`, `should describe a game
  that stayed in the repertoire`, `should list a game no repertoire reviewed without where it left`, `should ignore
  games of a previous username in the game list`, `should list no games if none is stored`.
- [x] Practise one line (`line` on session start): `should practise every move of a line with all`, `should practise
  only the due moves of a line`, `should finish at once if the line is not in the repertoire`, `should fail to start if
  the line is illegal`.
- [x] Route table and old URLs: switch `routes.ts` and `app-routes.tsx` to the new route table (remove the old
  builders and `browse-redirect-screen.tsx`, add `legacy-redirect-screen.tsx`, `/openings`, `/openings/practice`,
  `/games/train`, `/games/:gameId` placeholders that later tasks fill), move every existing caller and test to the new
  URLs. Tests: `should redirect an old builder URL keeping its line`, `should redirect an old tree URL to the
  repertoire tree`, `should redirect an old practice URL to the repertoire practice`, `should redirect an old practice
  URL without repertoire to the review of every repertoire`, `should redirect the old train URL to the Train tab`,
  `should show a not found page inside the shell` (existing); logic: `legacy-url.test.ts` (4 tests), `routes.test.ts`
  `should build every route`.
- [x] Sidebar (replaces top bar, breadcrumbs and theme toggle; delete `breadcrumb.tsx`, `breadcrumb-slot.ts`,
  `theme-toggle.*`, the shell's breadcrumb uses; brand "chessbook", `index.html` title "Chessbook"; strip layout below
  640 px): `should mark the current section in the sidebar`, `should open each section from the sidebar`, `should show
  the number of due moves next to Openings`, `should cap the due count shown next to Openings`, `should name the app
  chessbook`, `should show the saved light theme` (existing).
- [x] Openings header and landing (`OpeningsLayout`, repertoire switcher, "+" with the add dialog moved from Home,
  tabs; `OpeningsLandingScreen`): `should open the first White repertoire from the openings landing`, `should offer to
  add a repertoire if there are none`, `should create a repertoire from the header and open its builder`, `should
  switch repertoire keeping the section`, `should open the overview when switching from settings`, `should show the
  due count on the Practice tab and mark the current tab`; logic: `openings-section.test.ts` (2 tests).
- [x] Openings overview (`repertoire-overview-screen.tsx` from `repertoire-screen.tsx`: tiles, biggest gaps with Fill
  and Autofill all gaps, repertoire quality, import and settings links): `should show coverage, mastery and saved
  moves`, `should open the builder at the biggest gap`, `should practise the due moves or all of them if none is due`,
  `should list the biggest gaps with a link to fill each`, `should open autofill for all gaps`, `should show the
  repertoire quality`, `should link to import and repertoire settings`, `should say the repertoire was not found`
  (existing), `should poll while the repertoire is updating` (existing).
- [x] Repertoire settings with depth selects (`repertoire-settings-screen.tsx`; coverage and line depth pickers become
  selects shared with global Settings): `should save an own coverage depth from the select`, `should reset the coverage
  depth to the global setting`, `should select the own preset if it equals the global setting`, `should override and
  reset the line depth`.
- [x] Tree tab (board left, single status dot, "Needs an answer", legend, selected-move panel; drop the repertoire
  picker): `should show one status dot per own move and needs an answer for gaps`, `should describe a selected own
  move with its replies`, `should describe a selected opponent move`, `should link the selected move to practise its
  line and build from it`, `should not offer to practise a line without moves of mine`; logic:
  `tree-move-summary.test.ts` (5 tests).
- [x] Build tab without banner (delete `mode-banner.tsx` and its uses in builder and practice): `should return to the
  overview on Escape` (existing), `should not show a mode banner`.
- [x] Practice tab and review of every repertoire (`?line=`, leave targets): `should start a session on a line from
  the URL`, `should practise every repertoire from the openings review URL`, `should return to the overview when
  leaving a repertoire session`, `should return home when leaving the review of every repertoire`, `should not show a
  mode banner`.
- [x] My games table (`GamesLayout` with accounts, game count, Sync now and tabs; table, chips, paging, "Review the N
  fixes"; delete the Mistakes / Gaps / Performance tab components and the `lib/game-review*` code only they used;
  sync invalidates the game list and train overview): `should list every game with where it went off-book`, `should
  filter games by kind and side from the URL`, `should change the filters with the chips and keep them in the URL`,
  `should say no game matches the filters`, `should show twenty games then more`, `should link to review the fixes`,
  `should open a game page from its row`, `should invite to connect accounts` (existing), `should sync games and show
  the new ones`; logic: `off-book.test.ts` (6 tests), `game-filter.test.ts` (4 tests).
- [x] Game page (`game-screen.tsx`): `should show a mistake before it is played with both arrows`, `should link a
  mistake to practise its line`, `should show a gap after the opponent move and build from there`, `should show the
  final position of a game that stayed in book`, `should go back to the list with its filters`, `should say the game
  was not found`; logic: `game-view.test.ts` (3 tests).
- [x] Train tab (`/games/train` under `GamesLayout`, restyled per `Train.dc.html`): `should show the train overview
  under the My games tabs` (existing), `should link to the Games tab if there are no games`.
- [x] Home "Today" (header, Opening review card, Train from my games card, repertoire rows, recent games; delete the
  hero, checkerboard, `daily-ring.*` and `lib/practice-hero.ts`): `should show the goal and streak of today`, `should
  split the due moves between White and Black openings`, `should say all caught up with the next review`, `should
  invite a user without moves to build their first lines` (existing), `should show the positions to train and the
  games that left the repertoire`, `should invite to connect an account to train from games`, `should list the
  repertoires with coverage, mastery and due moves`, `should list the four most recent games`, `should send first-time
  users to onboarding` (existing); logic: `opening-review.test.ts` (3 tests), `today-line.test.ts` (3 tests).
- [x] Settings regrouped (grouped rows per `Settings.dc.html`, depth selects, winning lines row, theme Dark/Light,
  sounds and animation under Board and appearance): `should show the settings groups in order`, `should save a coverage
  depth from the select`, `should show a custom coverage depth as a disabled selected option`, `should save a line
  depth from the select`, `should switch the theme from settings`, `should restore the theme if saving it fails`.
- [x] Onboarding and import placement, then the unslop sweep (onboarding eyebrow instead of breadcrumb; import under
  the Openings header; remove the remaining glows, gradients and decorative badges and any component, CSS module or
  `lib/` function no longer imported, checked with `grep` before deleting): `should show the step as an eyebrow`;
  existing import tests on `/openings/:id/import`.

## End to end

- [ ] `navigation.spec.ts`: `should move between the four sections from the sidebar and land old URLs on the new ones`.
- [ ] `tree.spec.ts`: `should practise a line selected in the tree`.
- [ ] `games.spec.ts`: `should sync games, filter those that left the repertoire and review one`.
- [ ] `repertoire.spec.ts`: `should create a repertoire from the openings header, rename it and set its own coverage
  depth`.
- [ ] `repertoire.spec.ts`: `should delete a repertoire`.
- [ ] `repertoire.spec.ts`: `should autofill the gaps of a repertoire and remove the autofilled moves`.
- [ ] `practice.spec.ts`: `should practice the due moves of a line and show the summary` (from Home's "Review N
  moves").
- [ ] `settings.spec.ts`: `should keep settings across a reload`.
- [ ] `settings.spec.ts`: `should keep the theme chosen in settings across a reload`.
- [ ] `settings.spec.ts`: `should export a repertoire as a PGN download`.
- [ ] `tree.spec.ts`: `should trim a branch from the tree and rebuild it` on the Tree tab.
- [ ] `train.spec.ts`: `should train a position from my synced games` from My games › Train.
- [ ] `builder.spec.ts`: `should build a line from explorer candidates and the board, then browse it`.
- [ ] `builder.spec.ts`: `should end a winning line and explain the position`.
- [ ] `import.spec.ts`: `should import a pasted PGN and a Lichess study into a repertoire`.
- [ ] `onboarding.spec.ts`: `should onboard a first-time user and land on home with the moves they added`.
- [ ] `model-games.spec.ts`: `should open a master game from the builder and play through it`.

## Documentation

- [ ] `README.md`: describe the four sections and the new URLs where it names screens; `smoke-tests/README.md` if it
  names old routes.

## Verification

- [ ] Run `pnpm build`, `scripts/run-tests.sh --lint`, `scripts/run-tests.sh --coverage --e2e` and
  `scripts/run-tests.sh --all`; all green.
- [ ] Start the app isolated as in `CLAUDE.md` ("Running the real app isolated"), seed through the API (onboarded,
  `POST /api/repertoires/:id/import` with a few lines in both default repertoires, usernames `hero` + sync), and in a
  headless browser at 1440×900 check each screen against its `design-reference/*.dc.html`: Home shows "Today", the
  Opening review card with the White/Black split and the four recent games; `/openings/<id>` shows the switcher, four
  tabs, three tiles, biggest gaps with "Fill" and "Repertoire quality"; the Tree tab shows the board left, one dot per
  own move, "Needs an answer" and the selected-move panel; `/games` shows the table, chips and "Review" links;
  `/games/<id>` shows the board with arrows; `/games/train` and `/settings` show their groups. Assert no element on any
  page has text "local", "Building" or "Practicing" banners, and take a screenshot of each to compare.
- [ ] At 390 px wide, check the sidebar is a strip above the Home screen and every link is reachable.
- [ ] With `curl` against the isolated server: `GET /api/games` lists the synced games with `offBook`; `POST
  /api/practice/sessions` with `{"repertoireId":…,"all":true,"line":["e2e4"]}` answers 201 with a prompt on the line,
  and with `"line":["e2e4","e2e4"]` answers 400.
- [ ] In the browser, open `/repertoires/<id>/build?line=e2e4`, `/tree?repertoire=<id>`, `/practice?all=true` and
  `/train` and record that each lands on its new URL with Back not returning to the old one.
