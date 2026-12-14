## Review

- Tidy the game review page and the My games list: e.g. opening `/games` on a 1920 px screen now shows a full-width
  table with White and Black columns and no off-book column; a game's panel has "Won · … · White · Lichess ↗" on one
  line, no "My games" link, no count chips, key moments under Blunders / Mistakes / Inaccuracies, and a Moves tab
  with one move number per line.
- "Sidebar" in the brief is read as the game page's side panel (its "My games" back link), not the app's main
  navigation, whose "My games" entry stays: it is the only way to the list.
- With the back link gone, the router state that carried the list's filters to the game page is dropped too, not
  kept unused.
- Key moments are grouped under headed sections with counts, not merely re-sorted: the headings carry the counts the
  removed chips showed.
- The move list gets an opt-in row layout used only by the Moves tab, not a global change: practice, builder, train
  and model games keep their inline flowing list.
- White/Black cells name me with my username on the game's site ("You" without one), like the game page's player bar.
- Width: the My games page's 1120 px cap is removed (no cap), which also widens its Train tab that shares the layout.
- New: `keyMomentGroups`, `KeyMomentGroup`, `gamePlayers`, `GamePlayer`; removed: `reviewCounts`, `ReviewCount`,
  `GameHeader`'s `backTo` prop.
- Storage, schema and API: none. Out of scope: the off-book wording itself, the games filters, other move lists.
- Risk: the e2e specs assert the removed column and chips; they are updated in this change.
- Decided while building: `should ask to analyse an old game and show it once done` asserts the "Well played" note,
  not the removed chips, and `countLabel` (used only by them) is removed too.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the
  prose below.

## Types & Signatures

```ts
// apps/web/src/lib/key-moments.ts
export interface KeyMomentGroup {
  /** blunder | mistake | inaccuracy */
  readonly classification: MoveClassification;
  /** `Blunders` */
  readonly title: string;
  /** game order */
  readonly moments: readonly KeyMoment[];
}

/** Blunders, then mistakes, then inaccuracies; empty groups left out. */
export function keyMomentGroups(moments: readonly KeyMoment[]): KeyMomentGroup[];
```

```ts
// apps/web/src/lib/game-players.ts
export interface GamePlayer {
  readonly name: string;
  readonly rating?: number | undefined;
  readonly me: boolean;
}

/** Both players by colour: the opponent, and me named by my username on the game's site, else `You`. */
export function gamePlayers(
  game: Pick<GameListItem, 'source' | 'mySide' | 'opponent' | 'opponentRating' | 'myRating'>,
  usernames: Pick<Settings, 'lichessUsername' | 'chesscomUsername'>,
): Record<Side, GamePlayer>;
```

```ts
// apps/web/src/lib/review-counts.ts
// removed: ReviewCount, reviewCounts; accuracyLine stays
```

## Call Stack

My games table:

```
GamesScreen
  useSettings() → settings
  GamesTable({ games, usernames: settings })
    per row: gamePlayers(game, usernames) → { white, black }   // White, Black cells; no offBookText
    navigate(routes.game(gameId))                              // no router state
```

Game page panel:

```
GameScreen → GameBoard
  GameHeader({ game })                     // site link inline after gameHeaderLine(game, now); no "My games" link
  ReviewTab({ game, view, analysis, … })
    AnalysisStatus                         // only "Analysing this game…" / failure note; no count chips
    KeyMoments({ groups: keyMomentGroups(keyMoments(result, game.clocks)), open, onToggle, … })
      per group: heading (title + count), then its rows as today
  MovesTab({ …, moveList: MoveList({ …, layout: 'rows' }) })
    MoveList: one grid row per move number: number | White move + time | Black move + time; variation row spans
```

## Test Plan

1. Through the entry point (component tests)

   - Game page header without a way back to the list — `apps/web/src/screens/game-screen.test.tsx`
     - `should link to the game on its site on the result line`: the "Open on Lichess" link (text "Lichess ↗",
       href the game's URL) is inside the element showing "Won · … · White" (replaces "should link to the game on its
       site").
     - `should show no link back to my games`: opened from `/games?filter=mistake`, the panel has no "My games" link
       (replaces "should go back to the list with its filters after switching tab").
   - Review tab without count chips — `game-screen.test.tsx`
     - `should show no counts of my moves once analysed`: no "My moves" list and no "1 blunder" / "1 best" text, while
       Key moments lists the blunder (replaces "should show my error counts and best moves").
     - existing `should ask to analyse an old game and show it once done` and `should say the analysis failed` still
       pass.
   - Key moments grouped by severity — `game-screen.test.tsx`
     - `should group my flagged moves by severity with the worst first`: an analysis with my inaccuracy, blunder,
       mistake and blunder shows headings Blunders (2), Mistakes (1), Inaccuracies (1) in that order, each group's
       rows in game order.
     - `should leave out a severity without flagged moves`: only blunders flagged → only the Blunders heading.
     - existing `should list my flagged moves with the best move, evals and my clock` and the open-moment tests still
       pass.
   - Moves tab one move number per line — no component test: jsdom has no layout (frontend conventions' deliberate
     deviation); covered by group 4 and a `## Verification` check. Existing `should show the time spent on each move
with a bar` and `should show the variation after the move it replaces` still pass.
   - Games table by colour — `apps/web/src/screens/games-screen.test.tsx`
     - `should list every game with both players, result, accuracy, opening and date`: rows' text has White and Black
       player name + rating and no off-book wording (replaces "should list every game with where it went off-book").
     - `should name me with my username on the game's site`: a Chess.com game as Black shows my Chess.com username
       and rating under Black.
     - `should name me You without a username for the game's site`.
     - `should open a game page by clicking anywhere on its row`: drops its back-link assertion, asserts the path.
   - My games page width — no component test (layout); covered by a `## Verification` check.

2. Below the entry point (logic tests)

   - `apps/web/src/lib/key-moments.test.ts` (supports Key moments grouped)
     - `should group moments by severity in game order`
     - `should leave out empty groups`
   - `apps/web/src/lib/game-players.test.ts` (supports Games table by colour)
     - `should put me on my side with my Lichess username`
     - `should use my Chess.com username on a Chess.com game`
     - `should name me You without a username for the site`
   - `apps/web/src/lib/review-counts.test.ts`: the `reviewCounts` tests are deleted; the accuracy line tests stay.

3. End to end (`smoke-tests/specs/`)

   - `games.spec.ts` `should sync games, filter those that left the repertoire and review one`: the villain2 row is
     asserted by its players (my username and villain2) instead of "repertoire says e4"; on the game page the side
     panel has no "My games" link and "Open on Lichess" is still there.
   - `game-analysis.spec.ts` `should analyse synced games with the engine and show the analysis of one`: the "My
     moves" counts assertion is replaced by "no My moves list" and the Key moments heading.
   - `game-review.spec.ts` `should review a Chess.com game with clocks, ratings and material and practise a key
moment`: on the Moves tab, the first two move-number rows are on different lines and their White moves share the
     same left edge.
