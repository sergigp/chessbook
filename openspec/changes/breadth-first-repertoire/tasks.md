# Tasks

## Walking skeleton

- [x] Create every type and signature of design.md `## Types & Signatures` in the files it names, behaviour unchanged: `LineDepth` (whole schema, presets, `NO_LINE_LIMIT`, `DEFAULT_LINE_DEPTH`, `isWithinLineDepth` returning `true`), `Settings.lineDepth` default 10, `Repertoire.lineDepth` + `withLineDepth`, overview `lineDepth`/`ownLineDepth` filled from the repertoire and settings, `RepertoireResponse.lineDepth`; migration `0003_line_depth` (`repertoire.line_depth` nullable integer, `DELETE FROM coverage_cache`) and `database-schema.ts`; the SQLite repertoire repository maps `line_depth`; `AnalysisLimits` threaded through `analyseRepertoire`, `analysisVersion` (depth in the content), `selectTrimmable`, `AnalysedRepertoire`; `PositionIncidence.ply` recorded (fewest plies); `byFillPriority` used for `analysis.gaps`; `RepertoirePatch.lineDepth` and the `PATCH /api/repertoires/:id` validator (`LineDepth.nullable().optional()`) applying it; `PracticeGraph.lineDepth` passed by the scope loader; `isNeeded` takes the depth (ignored); `MAX_FILLS_PER_REQUEST` replaces `MAX_GAPS_PER_REQUEST`; web `positionNeed`/`gapCallout(need, lineDepth)` replacing `isPositionNeeded`, `autoPlayedReply` (returning `chooseAutoReply`'s answer), `lineDepthNote` returning `''`, `LineDepthPicker` (not yet rendered), `BuilderView` `lineDepth` prop passed by the builder and onboarding screens; test builders gain defaults (`lineDepth` in web overview/settings factories, server repertoire builders, `buildPracticeGraph` callers with `NO_LINE_LIMIT`); update existing expected bodies for the new `lineDepth` fields. Done when `pnpm check` passes with no new test.

## Behaviour

- [x] Line depth setting: `PATCH /api/settings` accepts `lineDepth`; Settings screen "Line depth" card with `LineDepthPicker`.
  - `should return defaults` (expects `lineDepth: 10`)
  - `should update the line depth`
  - `should fail to update with a line depth outside 1 to 60`
  - web: `should save the line depth`, `should show a custom line depth as read-only`
  - group 3: `line-depth.test.ts` (all)
- [x] Per-repertoire line depth: override set/reset, overview fields, coverage note "up to move N", line depth picker in repertoire settings.
  - `should set and reset the line depth of a repertoire`
  - `should fail to set a line depth outside 1 to 60`
  - `should give the effective and own line depth in the overview`
  - web: `should save a line depth override and go back to the global setting`, `should show coverage, mastery, stats and the biggest gaps of a repertoire` (note text)
  - group 3: `line-depth-note.test.ts` (all)
- [x] Gaps and coverage within the line depth: depth cap in the analysis walk (`isWithinLineDepth`, capped positions walked as ended without evaluation lookups), version includes the depth.
  - `should not list a gap past the line depth`
  - `should list a gap at my last move within the line depth`
  - `should count positions past the line depth as covered`
  - `should recompute the analysis when the line depth changes`
  - `should not tag a gap past the line depth in the tree`
  - group 3: `repertoire-analysis.test.ts` `should record no gap past the line depth`, `should walk stored moves past the line depth without looking up their evaluations`, `should record the fewest plies of any path to a position`
- [x] Breadth-first autofill: one priority queue seeded from the gaps, replies within the depth, 200-fill cap; the 24-ply cap removed.
  - `should autofill a gap with the most effective move and its needed replies`
  - `should fill the most frequent positions first when the budget runs out`
  - `should stop autofilling at the line depth`
  - `should resume autofilling below a gap that is already answered`
  - `should autofill every gap until the lookup budget runs out`
- [x] Trim past the line depth (`selectTrimmable` with `PositionIncidence.ply`).
  - `should trim non-manual moves past the line depth`
  - `should count moves past the line depth on a dry run`
  - `should keep a move reached within the line depth through a transposition`
  - `should trim non-manual moves below half the threshold`
  - group 3: `trim-selection.property.test.ts` `should never select a manual move or a move played within the line depth above half the threshold`
- [x] Builder replies and auto-reply: auto-play only the single reply needing a move, stay on the replies otherwise, "Playing the only reply that needs a move…", replies past the depth Optional, past-depth callout.
  - `should stay on the replies after saving a move when several need one`
  - `should play the only reply that needs a move`
  - `should step forward to the most likely reply that still needs a move`
  - `should label replies past the line depth optional`
  - `should explain a position past the line depth`
  - `should save a chosen candidate and stay on the replies` (renamed from `should save a chosen candidate and play the most likely reply`)
  - group 3: `builder-gap.test.ts` `should say past depth at twice the depth`, `should describe a position past the line depth`; `auto-reply.test.ts` `should auto-play the only reply needing a move`, `should auto-play nothing with several replies needing a move`, `should auto-play nothing once the line ended`
- [x] Practice stops at the line depth (`extendToLeaf` with the start ply and `graph.lineDepth`).
  - `should start a complete-lines session planning the whole line`
  - `should end a complete-lines plan at the line depth`
  - `should plan up to a pending move past the line depth`
- [x] Game review within the line depth (`isNeeded` with the effective depth).
  - `should detect a gap when the opponent plays a needed unprepared move`
  - `should not detect a gap past the line depth`
  - `should not treat an early novelty without explorer data past the line depth as a gap`

## Adapters

- [x] Migration `0003_line_depth`: `database.test.ts` `should add the line depth column and drop cached analyses when upgrading`.
- [x] SQLite repertoire repository: new `sqlite-repertoire-repository.test.ts` `should read back a repertoire with its own line depth`.

## End to end

- [x] `smoke-tests/specs/builder.spec.ts` `should build a line from explorer candidates and the board, then browse it`: pick 1…e5 and 2…Nc6 in the replies instead of waiting for auto-play.
- [x] `smoke-tests/specs/onboarding.spec.ts` `should onboard a first-time user and land on home with the moves they added`: pick 1…e5 in the replies after 1.e4.
- [x] `smoke-tests/specs/settings.spec.ts` `should keep settings across a reload`: choose "7 moves" under "Line depth", poll `lineDepth: 7`, assert it checked after reload.

## Documentation

- [x] `README.md` `## Features`: extend the coverage bullet with the line depth (default 10 moves, per repertoire) and breadth-first autofill.

## Verification

- [ ] Run `pnpm build`, `scripts/run-tests.sh --lint`, `scripts/run-tests.sh --coverage --e2e` and `pnpm check`; all green.
- [ ] Real app, run isolated as in CLAUDE.md "Running the real app isolated" (stub explorer, temp database): `PATCH /api/settings {"onboarded":true}`, create a white repertoire, import `1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d4 exd4 6.cxd4 Bb4+ 7.Bd2 Bxd2+ 8.Nbxd2 d5`; `curl` the overview at the default (whole body: `lineDepth: 10`, no `ownLineDepth`), then `PATCH` `lineDepth: 3` and assert `ownLineDepth: 3`, `coverage` not lower, and `GET /gaps?limit=50` lists no line longer than 5 plies; `PATCH {"lineDepth": 61}` → 400.
- [ ] Same app, a fresh white repertoire with 1.e4: `POST /autofill` with `maxLookups: 8` and depth 10; `GET /tree` shows White's 2nd move after several 1st replies (e5, c5, e6…) and no move beyond the 3rd under 1…e5 while a sibling is unanswered; repeat calls until `remaining: false` and assert no saved move at or past ply 20.
- [ ] Same app, a repertoire with autofilled moves past move 3 (autofill at depth 10, then `PATCH` `lineDepth: 3`): `POST /trim {"dryRun":true}` counts them (`removed > 0`), then `dryRun: false` and the tree has no non-manual move played at or past ply 6.
- [ ] Playwright MCP browser on the same app: Settings shows the "Line depth" card with "10 moves" checked, choosing "7 moves" sends `PATCH /api/settings` `{ "lineDepth": 7 }`; the repertoire overview note reads "…up to move 7." (screenshot); in the builder play 1.e4 in an empty repertoire and assert the URL stays `line=e2e4` with the replies listed (screenshot); with `lineDepth: 2` open `line=e2e4,e7e5,g1f3` and assert replies read "Optional", and at `line=e2e4,e7e5,g1f3,b8c6` the callout reads "This position is past your line depth (move 2), so it is optional."
- [ ] Same app: practice a repertoire `1.e4 e5 2.Nf3 Nc6 3.Bc4` with own `lineDepth: 2` in `lines-every-time`: in the Playwright MCP browser practise it, play e4 and Nf3, and assert the next prompt starts a new line from the initial position (1.e4 asked again) instead of auto-playing 2…Nc6 and asking 3.Bc4; screenshot.
