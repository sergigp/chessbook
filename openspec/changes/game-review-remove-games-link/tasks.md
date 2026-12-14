## Walking skeleton

- [x] Create `keyMomentGroups`/`KeyMomentGroup` in `apps/web/src/lib/key-moments.ts` and `gamePlayers`/`GamePlayer` in
      `apps/web/src/lib/game-players.ts` with trivial bodies (`[]`; both players `{ name: '', me: false }`), and an
      optional `layout?: 'inline' | 'rows'` prop on `MoveList` (default `'inline'`, ignored for now). Nothing calls
      them yet; `pnpm check` is green.

## Behaviour

- [x] Game page header without a way back to the list: remove `GameHeader`'s `backTo` prop and "My games" link, put
      the site link inline after the result line, drop `BackState` in `game-screen.tsx` and the `state` the games
      table and `setTab` pass. Tests: `should link to the game on its site on the result line`, `should show no link
    back to my games` (replacing the two tests named in the design).
- [x] Review tab without count chips: the Review tab keeps only the analysing / failed notes; delete `reviewCounts`,
      `ReviewCount` and their tests and the now-unused chip styles. Tests: `should show no counts of my moves once
    analysed` (replacing `should show my error counts and best moves`).
- [x] Key moments grouped by severity: `KeyMoments` renders `keyMomentGroups(...)` as headed groups with counts.
      Tests: `should group my flagged moves by severity with the worst first`, `should leave out a severity without
    flagged moves`; logic: `should group moments by severity in game order`, `should leave out empty groups`.
- [ ] Moves tab one move number per line: implement `MoveList`'s `layout: 'rows'` (a grid: number | White move + time
      | Black move + time; the variation row spans every column) and pass it from the game screen's Moves tab only.
      No unit test (layout); proven by the `game-review.spec.ts` step below and the Verification check.
- [ ] Games table by colour: columns White, Black, Result, Accuracy, Opening, Date, Review via `gamePlayers` (the
      screen passes the settings' usernames); remove the off-book column. Tests: `should list every game with both
    players, result, accuracy, opening and date`, `should name me with my username on the game's site`, `should name
    me You without a username for the game's site`, updated `should open a game page by clicking anywhere on its
    row`; logic: `should put me on my side with my Lichess username`, `should use my Chess.com username on a
    Chess.com game`, `should name me You without a username for the site`.
- [ ] My games page width: remove the `max-width` of the games page frame in `games.module.css` (Games and Train
      tabs). No unit test (layout); proven by the Verification check.

## End to end

- [ ] `smoke-tests/specs/games.spec.ts`: assert the villain2 row by its players instead of the off-book wording, and
      no "My games" link in the game's side panel.
- [ ] `smoke-tests/specs/game-analysis.spec.ts`: replace the "My moves" counts assertion with no "My moves" list and
      the Key moments heading.
- [ ] `smoke-tests/specs/game-review.spec.ts`: on the Moves tab, assert the first two move-number rows are on
      different lines with their White moves left-aligned.

## Verification

- [ ] Run `pnpm check`, `scripts/run-tests.sh --all`, `scripts/run-tests.sh --lint`, `scripts/run-tests.sh --e2e`
      and `pnpm build`; all green.
- [ ] Serve the built app isolated (CLAUDE.md "Running the real app isolated"), set a Lichess username `hero-…`
      through the API, sync, and drive `/games` in a headless browser at 1920×1080: the header cells read White,
      Black, Result, Accuracy, Opening, Date; no "Where it went off-book" header; the table's width is greater than
      1120 px and spans the main area minus the page padding. Screenshot.
- [ ] Same app: open an analysed game: the summary line and the "Open on Lichess" link share one line (same top
      within a few px), the side panel has no "My games" link, the Review tab has no "My moves" chips and its key
      moments headings appear in the order Blunders, Mistakes, Inaccuracies (those present). Screenshot.
- [ ] Same app: Moves tab: every move-number row of the Moves list has a distinct top, and all White move buttons
      share one left edge. Screenshot. Stop the app and remove its temp dir afterwards.
