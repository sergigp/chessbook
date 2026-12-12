## Review

- Repertoires become breadth-first: a line depth (global `lineDepth`, default 10 moves, per-repertoire override) makes positions reached after 2 × depth plies unneeded, autofill fills the most frequent positions first across all lines, the builder stops auto-playing down one line, trim drops autofilled moves past the depth, and complete-lines practice ends at the depth. Example: set Line depth to 7, open a 1.e4 repertoire built deep by an old autofill, and the overview reads "…1 in 150 games, up to move 7", gaps past move 7 vanish, "Trim N moves?" offers the autofilled moves past move 7, and "Autofill remaining gaps" fills White's 3rd move after 1…e5, 1…c5 and 1…e6 before White's 4th after any of them.
- The depth cap reuses the analysis walk's "ended line" path (coverage 1, no gaps, stored moves still walked), not a separate pass; unlike a winning line end it looks up no evaluation and records no `lineEnds`.
- Autofill keeps one priority queue (incidence desc, shorter line on ties) seeded once from the analysis' gaps, not a re-analysis per gap nor a recursion per reply; a cap of 200 filled positions per call replaces the 200-gap cap, and the depth replaces the 24-ply cap.
- "No limit" is the stored value 60 (the walk already stops at 120 plies), not `null`: a setting cannot be null and the override already uses `null` for "follow global".
- Builder: auto-play only the single reply "Needs a move" (`autoPlayedReply`), while →/End keep `chooseAutoReply` (most likely needed, else most likely); replies and own positions past the depth reuse the `optional` status, with a depth-specific callout text.
- Trim selects by the fewest plies any walked path takes to the move's position (`PositionIncidence.ply`, new), so a transposition reachable within the depth keeps its moves, matching the existing "needed line keeps it" rule.
- New/changed types: shared `LineDepth`, `LINE_DEPTH_PRESETS`, `NO_LINE_LIMIT`, `isWithinLineDepth`; `Settings.lineDepth`, `Repertoire.lineDepth`, `RepertoireOverview.lineDepth/ownLineDepth`, `RepertoireResponse.lineDepth`; server `AnalysisLimits`, `PositionIncidence.ply`, `AnalysedRepertoire.lineDepth`, `RepertoirePatch.lineDepth`, `PracticeGraph.lineDepth`, `byFillPriority`; web `PositionNeed`, `positionNeed`, `autoPlayedReply`, `LineDepthPicker`.
- Storage/API: migration `0003_line_depth` adds `repertoire.line_depth` (nullable integer) and empties `coverage_cache`; `PATCH /api/settings` and `PATCH /api/repertoires/:id` accept `lineDepth`; overview and repertoire responses gain fields (additive edits to `migrations.ts`, `database-schema.ts`).
- Out of scope: a depth for the home summaries' stats, re-scheduling practice cards of moves past the depth (individual mode keeps them due), a hard cap on autofill other than the depth.
- Assumptions: depth counts full moves (ply < 2 × depth needed); presets 5/7/10/12/15/No limit; custom values read-only; the 7→10 default and "applies to existing repertoires" follow the answer "configurable in settings, default 10" (no migration of the setting); unknown-incidence novelties also need to be within the depth; the replies after my last move within the depth are not saved by autofill.
- Risks: coverage and gaps change for every existing repertoire on upgrade (coverage only rises); with the depth breadth-first autofill saves fewer deep moves per call, so a full fill takes more calls (the client already loops on `remaining`).
- Decided while building: the onboarding intro no longer says "we answer with your opponents’ most common reply" (now false); it says to choose which reply to prepare.
- Check: the test names in ## Test Plan are the behaviour contract; review those and the verification report, not the prose below.

## Diagrams

Colours: green = new, yellow = changed, red = removed, plain = unchanged.

```mermaid
---
title: Stored tables
---
erDiagram
  repertoire ||--o{ repertoire_move : holds
  repertoire ||--o| coverage_cache : "analysis of"
  repertoire {
    text id PK
    real coverage_threshold
    integer line_depth "new, nullable"
  }
  coverage_cache {
    text repertoire_id PK
    text version "now includes the line depth"
    text json "positions gain ply"
  }
  classDef changed fill:#fff1c2,stroke:#b58900,color:#000
  class repertoire,coverage_cache changed
```

## Types & Signatures

```ts
// packages/domain/src/settings/line-depth.ts
/** Moves per line that need preparing: positions reached after 2 × depth plies or more are not needed. */
export const LineDepth = z.number().int().min(1).max(60).brand('LineDepth');
export type LineDepth = z.infer<typeof LineDepth>;
export const NO_LINE_LIMIT: LineDepth; // 60
export const DEFAULT_LINE_DEPTH: LineDepth; // 10
export const LINE_DEPTH_PRESETS: readonly { readonly name: string; readonly moves: number }[]; // 5,7,10,12,15 moves, No limit (60)
/** Whether a position reached after `ply` plies is within the depth (`ply < 2 × depth`). */
export function isWithinLineDepth(ply: number, depth: number): boolean;
```

```ts
// packages/domain/src/settings/settings.ts  (changed)
export const Settings = z.object({ /* …existing fields… */ lineDepth: LineDepth });
// DEFAULT_SETTINGS.lineDepth = 10; SettingsPatch derives it (Settings.partial())
```

```ts
// packages/domain/src/repertoire/repertoire.ts  (changed)
export const Repertoire = z.object({ /* …existing fields… */ lineDepth: LineDepth.optional() });
export function withLineDepth(repertoire: Repertoire, lineDepth: LineDepth | undefined): Repertoire;
```

```ts
// packages/domain/src/repertoire/repertoire-overview.ts  (changed)
export const RepertoireOverview = z.object({
  /* …existing fields… */
  /** effective line depth (own, else global) */
  lineDepth: z.number().int(),
  /** the repertoire's own line depth; absent when it follows the global setting */
  ownLineDepth: z.number().int().optional(),
});
```

```ts
// packages/domain/src/repertoire/repertoire-response.ts  (changed)
export const RepertoireResponse = z.object({ /* …existing fields… */ lineDepth: z.number().int().optional() });
```

```ts
// apps/server/src/domain/repertoire/position-incidence.ts  (changed)
export const PositionIncidence = z.object({
  incidence: z.number().min(0),
  line: Line,
  /** fewest plies of any walked path reaching it */
  ply: z.number().int().min(0),
});
```

```ts
// apps/server/src/domain/repertoire/repertoire-analysis.ts  (changed: limits object, depth cap)
export interface AnalysisLimits {
  readonly threshold: number;
  readonly lineDepth: LineDepth;
}
/** …a position at ply ≥ 2 × lineDepth is walked as an ended line (coverage 1, no gap), without an evaluation lookup. */
export function analyseRepertoire(
  graph: RepertoireGraph,
  limits: AnalysisLimits,
  explorer: ExplorerSnapshot,
  lineEnds?: LineEndInputs,
): AnalysisResult;
```

```ts
// apps/server/src/domain/repertoire/analysis-version.ts  (changed)
export function analysisVersion(
  moves: readonly RepertoireMove[],
  threshold: number,
  lineDepth: number,
  bandKey: string,
  winningThreshold: number,
): string;
```

```ts
// apps/server/src/domain/repertoire/gap-candidate.ts  (changed)
/** Fill order: higher incidence first, shorter line on ties (also the order of `analysis.gaps`). */
export function byFillPriority(a: GapCandidate, b: GapCandidate): number;
```

```ts
// apps/server/src/domain/repertoire/trim-selection.ts  (changed)
/** …adds: or played from a position whose fewest-ply path is past the line depth. */
export function selectTrimmable(
  graph: RepertoireGraph,
  analysis: RepertoireAnalysis,
  limits: AnalysisLimits,
): RepertoireMove[];
```

```ts
// apps/server/src/domain/services/coverage-calculator.ts  (changed)
export interface AnalysedRepertoire {
  /* …existing fields… */
  readonly lineDepth: LineDepth;
}
```

```ts
// apps/server/src/domain/services/autofiller.ts  (changed)
export const MAX_FILLS_PER_REQUEST = 200; // replaces MAX_GAPS_PER_REQUEST; MAX_AUTOFILL_PLIES is removed
export interface Autofiller {
  /**
   * Fills breadth-first: one queue by `byFillPriority`, seeded with the gaps (or the one at `gapEpd` / those below
   * it); each position gets the best candidate, then its needed replies within the line depth are saved and their
   * positions queued. Stops when the queue is empty, the lookup budget runs out or 200 positions were filled.
   */
  autofill(id: RepertoireId, request: AutofillRequest): Promise<Result<RepertoireDelta, AutofillError>>;
  removeAutofilled(id: RepertoireId): Promise<Result<RepertoireDelta, RepertoireNotFound>>;
}
```

```ts
// apps/server/src/domain/services/repertoire-manager.ts  (changed)
export interface RepertoirePatch {
  readonly name?: RepertoireName | undefined;
  readonly coverageThreshold?: FieldUpdate<CoverageThreshold> | undefined;
  /** Clearing it makes the repertoire use the global setting again. */
  readonly lineDepth?: FieldUpdate<LineDepth> | undefined;
}
```

```ts
// apps/server/src/domain/practice/practice-graph.ts  (changed)
export interface PracticeGraph {
  /* …existing fields… */
  /** effective line depth of the repertoire: complete-lines plans stop at ply 2 × lineDepth */
  readonly lineDepth: LineDepth;
}
export function buildPracticeGraph(
  repertoire: { readonly id: RepertoireId; readonly side: Side },
  moves: readonly RepertoireMove[],
  probabilities: MoveProbabilities,
  lineDepth: LineDepth,
): PracticeGraph;
```

```ts
// apps/server/src/domain/games/incidence.ts  (changed)
/** …and the position (reached after `ply + 1` plies) is within the line depth. */
export function isNeeded(incidence: number | undefined, ply: number, threshold: number, lineDepth: number): boolean;
```

```ts
// apps/web/src/lib/builder-gap.ts  (changed: replaces isPositionNeeded)
export type PositionNeed = 'needed' | 'rare' | 'past-depth';
/** Past the depth when `ply ≥ 2 × lineDepth`; else needed when incidence ≥ threshold or either is unknown. */
export function positionNeed(
  incidence: number | undefined,
  threshold: number | undefined,
  ply: number,
  lineDepth: number | undefined,
): PositionNeed;
export function gapCallout(need: PositionNeed, lineDepth: number | undefined): GapCallout;
```

```ts
// apps/web/src/lib/auto-reply.ts  (changed)
/** The reply to auto-play after my move: the only reply with status `gap`; undefined with none or several. */
export function autoPlayedReply(
  candidates: readonly ReplyCandidate[],
  answered: ReadonlySet<string>,
  incidence: number | undefined,
  threshold: number | undefined,
  lineEnded?: boolean,
): Uci | undefined;
```

```ts
// apps/web/src/lib/line-depth-note.ts
/** ", up to move 10" for the overview coverage note; "" for No limit. */
export function lineDepthNote(lineDepth: number): string;
```

## Call Stack

Analysis (overview, gaps, tree, trim, autofill seed):
- `CoverageCalculator.analyse(repertoire, lookup?)`
  - `analysisSubject`: `settingsOrDefaults` → `threshold = repertoire.coverageThreshold ?? settings.coverageThreshold`, `lineDepth = repertoire.lineDepth ?? settings.lineDepth`, `analysisVersion(moves, threshold, lineDepth, band.key, winningThreshold)`
  - cache hit on the same version → reuse; else `analyseWithLookups(graph, { threshold, lineDepth, winningThreshold }, …)` → `analyseRepertoire(graph, { threshold, lineDepth }, snapshot, { evaluations, winningThreshold })`
    - `visit(epd, incidence, line, ply, ended)`: `record(epd, incidence, line, ply)` (keeps min ply); `capped = !isWithinLineDepth(ply, lineDepth)`; `lineEnded = ended || capped || endsHere(epd)`; own/opponent visit as today with `lineEnded`
- `RepertoireOverviewer.overview` → `overviewOf(analysed)` adds `lineDepth`, `ownLineDepth: repertoire.lineDepth`

Autofill:
- `POST /api/repertoires/:id/autofill` → `Autofiller.autofill(id, { weights, gapEpd?, maxLookups? })`
  - `findRepertoire` → `lookupBudget` → `coverage.analyse(repertoire, budget.lookup)`
  - seeds: `gapEpd` ? (the gap | gaps `passesThrough(gap, gapEpd)` | `GapNotFound`) : `analysis.gaps`
  - `fillQueue(deps, fill, progressOf(analysed), seeds.toSorted(byFillPriority))`, loop while queue non-empty, budget not exhausted, fills < 200:
    - pop head; skip when `progress.answered.has(epd)` or `!isWithinLineDepth(line.length, lineDepth)`
    - `save` each move of `playLine(line)` not stored; `chooseMove` → `save(played)`; `endsLine(played.epdAfter)` → next
    - `budget.lookup(played.epdAfter)` → `replyProbabilities` filtered by `incidence × p ≥ threshold` and `isWithinLineDepth(line.length + 2, lineDepth)`
    - per reply: `save(answer)`; unless `endsLine(reply.epdAfter)`, insert `{ epd: reply.epdAfter, line: [...line, uci, reply.uci], incidence: incidence × p }` by `byFillPriority`
  - `{ added, removed: 0, remaining: budget.exhausted() || queue left }`

Trim:
- `POST /api/repertoires/:id/trim { dryRun }` → `Trimmer.trim(id, dryRun)` → `coverage.analyse(repertoire)` → `selectTrimmable(graph, analysis, { threshold, lineDepth })`: a move is trimmable when non-manual and (`moveIncidence < threshold/2` or `!isWithinLineDepth(analysis.positions[move.epd].ply, lineDepth)`); whole-subtree rule and `withOrphans` unchanged

Repertoire and settings updates:
- `PATCH /api/repertoires/:id { lineDepth: n | null }` → `toRepertoirePatch` (`null` → `{ kind: 'clear' }`) → `RepertoireManager.update` → `applyPatch` → `withLineDepth` → `repertoires.save` (column `line_depth`) → `toRepertoireResponse` adds `lineDepth`
- `PATCH /api/settings { lineDepth }` → existing `SettingsManager.update` (schema-driven)

Practice:
- `PracticeScopeLoader` → per repertoire `buildPracticeGraph(repertoire, moves, probabilities, repertoire.lineDepth ?? settings.lineDepth)`
- `practice-engine` `jump` / `continuePlan` → `extendToLeaf(graph, epd, state, startPly)`: stops once `startPly + extension.length ≥ 2 × graph.lineDepth` (start ply = plies before the extension, so the pending move is always in the plan)

Game review:
- `GameReviewer.reviewGame` (`novelty`) → `isNeeded(incidence, deviation.ply, threshold, repertoire.lineDepth ?? settings.lineDepth)`

Web builder:
- `BuilderScreen` / `OnboardingScreen` → `<BuilderView threshold lineDepth={overview.lineDepth} …>`
  - `pastDepth = !isWithinLineDepth(line.length + 1, lineDepth)` (replies) → `replyStatus(reply, answered, incidence, threshold, lineEnded || pastDepth)`
  - `upcoming = chooseAutoReply(...)` for →/End; `autoPlayed = autoPlayedReply(..., lineEnded || pastDepth)` → `useAutoReply(line, autoPlayed, onNavigate)`
  - `gapCallout(positionNeed(incidence, threshold, line.length, lineDepth), lineDepth)`
- `RepertoireOverviewPanel` note → `lineDepthNote(overview.lineDepth)`
- `SettingsScreen` "Line depth" card and `RepertoireSettingsPanel` → `LineDepthPicker` → `save({ lineDepth })` / `save({ lineDepth: n ?? null })`

## Test Plan

### 1. Through the entry point

Line depth setting (`apps/server/src/application/http/settings.test.ts`, then web `apps/web/src/screens/settings-screen.test.tsx`)
- `should return defaults` — existing test, expected body gains `lineDepth: 10`.
- `should update the line depth` — `PATCH { lineDepth: 7 }`: 200 with 7, read back 7.
- `should fail to update with a line depth outside 1 to 60` — `61`: 400 (unmigrated database).
- (web) `should save the line depth` — clicking "7 moves" sends `PATCH /api/settings { lineDepth: 7 }`, the radio is checked.
- (web) `should show a custom line depth as read-only` — stored 8: "Custom — 8 moves" checked; clicking it sends nothing.

Per-repertoire line depth (`apps/server/src/application/http/repertoires.test.ts`, then web `apps/web/src/screens/repertoire-screen.test.tsx`)
- `should set and reset the line depth of a repertoire` — `{ lineDepth: 7 }` → body with `lineDepth: 7`, then `null` → body without it; stored repertoire matches.
- `should fail to set a line depth outside 1 to 60` — `0`: 400 (unmigrated database).
- `should give the effective and own line depth in the overview` — global 10, own 5: `lineDepth: 5, ownLineDepth: 5`; without own: `lineDepth: 10`, no `ownLineDepth` (whole overview body).
- (web) `should save a line depth override and go back to the global setting` — "7 moves" sends `{ lineDepth: 7 }`, "Use my global setting" sends `{ lineDepth: null }`.
- (web) `should show coverage, mastery, stats and the biggest gaps of a repertoire` — existing test, note now "…1 in 150 games, up to move 10."

Gaps and coverage within the line depth (`repertoires.test.ts`)
- `should not list a gap past the line depth` — white, depth 2, `1.e4 e5 2.Nf3`: gaps endpoint lacks the position after 2…Nc6, lists the position after 1…c5.
- `should list a gap at my last move within the line depth` — black, depth 2, `1.e4 e5`: the position after 2.Nf3 is a gap.
- `should count positions past the line depth as covered` — the same repertoire's coverage at depth 2 is higher than at depth 10 (whole overview body at each).
- `should recompute the analysis when the line depth changes` — overview cached; `PATCH` own `lineDepth`; the next overview's `biggestGap` changes without explorer network calls.
- `should not tag a gap past the line depth in the tree` — `GET /tree`: the move reaching the position past the depth has `gap: false`.

Breadth-first autofill (`repertoires.test.ts`)
- `should autofill a gap with the most effective move and its needed replies` — existing test, unchanged `added: 4`.
- `should fill the most frequent positions first when the budget runs out` — fixture with 1…e5 and 1…c5 gaps, `maxLookups` just enough for White's 2nd moves: both siblings answered, nothing deeper saved; `remaining: true`.
- `should stop autofilling at the line depth` — depth 2: saved moves end at White's 2nd move; no reply after it stored (whole `listByRepertoire`).
- `should resume autofilling below a gap that is already answered` — existing test, unchanged.
- `should autofill every gap until the lookup budget runs out` — existing test, unchanged.

Trim past the line depth (`repertoires.test.ts`, web `repertoire-screen.test.tsx`)
- `should trim non-manual moves past the line depth` — depth 2: autofilled 3.Bc4 removed, autofilled 2…Nc6 and manual 2…d6 3.d4 kept.
- `should count moves past the line depth on a dry run` — `{ added: 0, removed: 1 }`, nothing deleted.
- `should keep a move reached within the line depth through a transposition` — autofilled move whose position is reached at ply 3 via one order and ply 5 via another, depth 2: kept.
- `should trim non-manual moves below half the threshold` — existing test, unchanged.

Builder replies and auto-reply (`apps/web/src/screens/builder-screen.test.tsx`)
- `should stay on the replies after saving a move when several need one` — play 1.e4 in an empty repertoire: `POST` line `e2e4`, heading "Which…" / "What will your opponent play after 1.e4?", URL `line=e2e4`, no reply played after fake 300 ms.
- `should play the only reply that needs a move` — one gap reply, others prepared: "Playing the only reply that needs a move…" then URL gains it.
- `should step forward to the most likely reply that still needs a move` — existing test, unchanged.
- `should label replies past the line depth optional` — overview `lineDepth: 2` at `1.e4 e5 2.Nf3`: 2…Nc6 "Optional", no auto-reply.
- `should explain a position past the line depth` — `lineDepth: 2`, White's 3rd move, nothing saved: "No move saved here", "This position is past your line depth (move 2), so it is optional.", no "Autofill this gap".
- `should save a chosen candidate and play the most likely reply` — existing test, renamed `should save a chosen candidate and stay on the replies`, asserts no auto-play.

Practice stops at the line depth (`apps/server/src/application/http/practice.test.ts`)
- `should start a complete-lines session planning the whole line` — existing test, unchanged at default depth.
- `should end a complete-lines plan at the line depth` — depth 2, only e4 due: prompt plan `e2e4,e7e5,g1f3,b8c6`.
- `should plan up to a pending move past the line depth` — depth 2, only Bc4 due: plan ends with `f1c4`.

Game review within the line depth (`apps/server/src/application/http/games.test.ts`)
- `should detect a gap when the opponent plays a needed unprepared move` — existing test, unchanged.
- `should not detect a gap past the line depth` — depth 1, `1.e4 e5 2.Nf3 d6`: review `{ kind: none, ply: 3 }`.
- `should not treat an early novelty without explorer data past the line depth as a gap` — depth 1, unknown novelty at ply 2: `none`.

### 2. Real adapters

- `apps/server/src/infrastructure/shared/database.test.ts` `should add the line depth column and drop cached analyses when upgrading` — a database at `0002_train` with a repertoire and a `coverage_cache` row: after migrating, the repertoire reads back without `lineDepth` and the cache is empty.
- `apps/server/src/infrastructure/repositories/sqlite-repertoire-repository.test.ts` `should read back a repertoire with its own line depth` — save `lineDepth: 7`, find → 7; save `undefined` → absent.

### 3. Below the entry point

- `packages/domain/src/settings/line-depth.test.ts` (value object; supports "Line depth setting"): `should accept whole moves from 1 to 60`, `should reject 0, 61 and fractions`, `should need a position before ply twice the depth`.
- `apps/server/src/domain/repertoire/repertoire-analysis.test.ts` (supports "Gaps and coverage within the line depth"): `should record no gap past the line depth`, `should walk stored moves past the line depth without looking up their evaluations`, `should record the fewest plies of any path to a position`.
- `apps/server/src/domain/repertoire/trim-selection.property.test.ts` (supports "Trim past the line depth"): `should never select a manual move or a move played within the line depth above half the threshold`.
- `apps/web/src/lib/builder-gap.test.ts` (supports "Builder replies and auto-reply"): `should say past depth at twice the depth`, `should describe a position past the line depth`.
- `apps/web/src/lib/auto-reply.test.ts` (supports "Builder replies and auto-reply"): `should auto-play the only reply needing a move`, `should auto-play nothing with several replies needing a move`, `should auto-play nothing once the line ended`.
- `apps/web/src/lib/line-depth-note.test.ts` (supports "Per-repertoire line depth"): `should name the last move`, `should say nothing for no limit`.

### 4. End to end

- `smoke-tests/specs/builder.spec.ts` `should build a line from explorer candidates and the board, then browse it` — steps changed: after choosing 1.e4 the heading is "What will your opponent play after 1.e4?" (no auto-play, the recorded explorer data has several needed replies); the test clicks 1…e5 in the replies, and after 2.Nf3 clicks 2…Nc6, then continues as before.
- `smoke-tests/specs/onboarding.spec.ts` `should onboard a first-time user and land on home with the moves they added` — step changed: after 1.e4 the test picks 1…e5 in the replies before "Choose a response to 1…e5".
- `smoke-tests/specs/settings.spec.ts` `should keep settings across a reload` — step added: choose "7 moves" in "Line depth", polled `lineDepth: 7`, checked after reload.
