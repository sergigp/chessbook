# Proposal

## Why

The app grew screen by screen: a top bar with five links and breadcrumbs, a home hero with a checkerboard and glows,
coloured mode banners, badges everywhere, and the same jobs (practise, browse, review games) split across `/practice`,
`/tree`, `/train` and `/games`. The redesign groups everything into four sections the user thinks in (Home, Openings,
My games, Settings), drops the visual noise and the "local" suffix, and keeps the dark theme, amber accent, fonts and
board colours. Reference: `design-reference/*.dc.html` (6 screens, plain HTML with inline styles).

## What Changes

- **Shell**: a 4-item left sidebar (Home, Openings with the due count, My games, Settings at the bottom) replaces the
  top bar, its breadcrumbs and its theme toggle; it becomes a top strip below 640 px. Brand reads "chessbook" (logo,
  document title).
- **Routes** (**BREAKING** for links, kept working by redirects): `/openings/:id{,/build,/practice,/tree,/settings,/import}`,
  `/openings` (first repertoire), `/openings/practice` (review across all repertoires), `/games`, `/games/train`,
  `/games/:gameId`. Every old URL (`/repertoires/:id/*`, `/tree`, `/practice`, `/train`) redirects to its new one with
  its query.
- **Home = "Today"**: Opening review card (due split White/Black, daily goal), Train from my games card (positions
  ready, games that left the repertoire, gaps), compact repertoire rows, 4 most recent games.
- **Openings**: repertoire switcher + "+" and tabs Overview · Build · Practice · Tree. Overview gets coverage /
  mastered / saved-moves tiles, biggest gaps with Fill + Autofill all, repertoire quality, links to import and
  repertoire settings. Tree: board left, tree right, one status dot per move, gaps read "Needs an answer", a
  selected-move panel with "Practice line", "Build from here" and "Trim branch…".
- **Line-scoped practice**: `POST /api/practice/sessions` takes an optional `line`; the Practice tab takes `?line=`.
- **My games**: tabs Games · Train. Games is a filterable table of every synced game (new `GET /api/games`), each row
  opening a game page `/games/:gameId` with the board at the point it left the book. The old Mistakes / Gaps /
  Performance tabs go; `/train` becomes the Train tab.
- **Settings**: grouped rows (Rating, Repertoire building, Practice, Board and appearance, Online accounts, Reset);
  coverage and line depth become selects; the theme moves here.
- **Unslop**: no checkerboard hero, glows, daily ring, coloured "Building"/"Practicing" banners or decorative badges.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-shell`: route table, sidebar instead of top bar and breadcrumbs, old URL redirects, due badge, Home screen.
- `repertoire-management`: Openings section (landing, header, switcher), overview, settings pickers, tree and its
  selected-move panel.
- `repertoire-builder`: builder URL, no mode banner.
- `board`: board screen layout without a mode banner.
- `practice-sessions`: optional `line` on session start and its scope, practice URLs.
- `game-review`: game list endpoint, My games screen, filters and game page replace the review tabs.
- `game-sync`: sync from the redesigned games screen.
- `position-training`: train overview at `/games/train`.
- `settings-and-onboarding`: grouped Settings screen, selects for depths, theme control, onboarding without breadcrumb.
- `pgn-import-export`: import screen URL and placement.

## Complexity

**Level:** high · touches every screen, the route table, every screen test and smoke spec, plus two server changes
(new games list endpoint, line-scoped practice).

## Evidence

- Screenshots at 1440×900 of the six redesigned screens (Home, Openings overview, Openings tree, My games, My games ·
  Train, Settings) plus the game page and the Build and Practice tabs, in the dark theme, with seeded data, next to the
  matching `design-reference/*.dc.html` screen.
- One screenshot at 390 px wide showing the sidebar stacked above Home.
- A terminal log of the old URLs (`/repertoires/<id>/build?line=e2e4`, `/tree?repertoire=<id>`, `/practice?all=true`,
  `/train`) landing on their new URLs.
- The `scripts/run-tests.sh --all` summary.

## Manual checks for the reviewer

- Visual match against the design canvas (spacing, hierarchy, "unslopped" feel) in dark and light themes: judging
  taste needs a person's eye; the headless checks only prove what is on the page.
