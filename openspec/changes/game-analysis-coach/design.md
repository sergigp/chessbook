# Design

## Context

See proposal.md – Why. What exists today:

- Server: Hono + Kysely/SQLite, hexagonal-ish layout (`domain/` pure, `domain/services/` use cases,
  `infrastructure/repositories/` ports + adapters, `infrastructure/testing/` fakes). No background work at all: sync
  and review only run on `POST /api/games/sync`.
- Engine on the server: `uci-local-engine.ts` spawns a process **per evaluation**, depth 16, score + best move only
  (no PV, no multi-PV). Only used as the evaluator's fallback when `STOCKFISH_PATH` is set.
- Engine in the browser: `adapters/stockfish-engine.ts` (stockfish 19 lite WASM worker). Train analyses games in the
  browser in the background and stores `source: train` evaluations; mistake reasons (`lib/mistake-reason.ts`,
  `lib/material-balance.ts`) live in the web app.
- Games: `game` table holds PGN + repertoire review. Lichess export asks `clocks=false`; Chess.com PGNs have `%clk`.
- Verified: `node node_modules/stockfish/bin/stockfish-19-lite-single.js` speaks UCI on stdin/stdout under Node 24
  (depth 14 from the start in ~0.1 s, ~0.9 Mnps). `claude` is on the PATH (`~/.local/bin/claude`).
- Reference implementation: tintin (`server/core/game_analysis.py`, `evaluation.py`, `claude_bridge.py`), MIT.

## Goals / Non-Goals

**Goals:**
- Server owns engine work and scheduling; the browser only renders.
- Analysis is deterministic and testable (pure domain + fake engine); the LLM only writes prose over precomputed facts.
- Everything survives restarts (state in SQLite, derived queue, no in-memory-only results).
- Shippable in phases; each phase is green and useful on its own.

**Non-Goals:**
- Builder/practice/Train on the server engine (follow-up; see Refactor plan).
- Multi-user, remote deployment hardening, API-key or local-LLM backends, tablebases, cross-game insights.

## Architecture

Colours: green = new, yellow = changed.

```mermaid
flowchart LR
  subgraph web[apps/web]
    GS[games-screen]:::changed --> Q[queries/games]:::changed
    GP[game-screen]:::changed --> QA[queries/game-analysis]:::new
  end
  subgraph http[application/http]
    G[games.ts]:::changed
    A[analysis.ts]:::new
  end
  subgraph services[domain/services]
    SY[game-synchronizer]
    AN[game-analyser]:::new
    CO[game-coach]:::new
    CH[game-chat]:::new
    BW[background-worker]:::new
    SC[sync-scheduler]:::new
  end
  subgraph domain[domain/analysis + packages/domain]
    W[win-percent / classification / accuracy / clocks]:::new
    F[mistake-facts / coach-prompts]:::new
  end
  subgraph infra[infrastructure]
    EP[uci-engine-pool]:::new
    CL[claude-cli-coach-model]:::new
    AR[sqlite-game-analysis-repository]:::new
    CR[sqlite-coach-repository]:::new
  end
  Q --> G; QA --> A
  A --> AN & CO & CH
  SC --> SY --> BW
  BW --> AN --> EP
  BW --> CO --> CL
  CH --> EP & CL
  AN --> W & F
  CO --> F
  AN --> AR; CO --> CR; CH --> CR
  classDef new fill:#d4f5d4,stroke:#2e7d32,color:#000
  classDef changed fill:#fff1c2,stroke:#b58900,color:#000
```

Flow: scheduler (or "Sync now") → synchronizer stores games → `worker.kick()` → worker picks the next job
(requested game > backlog analysis > requested coach > backlog coach) → analyser sweeps with the engine pool, stores
the analysis → coach builds facts + prompt, calls the CLI, stores the text. Web polls `GET /api/games` /
`GET /api/games/:id/analysis` with TanStack Query `refetchInterval` while something is pending.

## Decisions

### D1 Engine: persistent UCI pool, native first, WASM fallback
`infrastructure/engine/uci-engine-pool.ts` keeps N long-lived UCI processes (`ucinewgame` per game, `Hash`,
`Threads`, `MultiPV` options), parses `info … multipv k … pv …` and returns `{ lines: [{ score, pv }] , depth }`
(side-to-move scores, normalised to White view by the caller). Binary: `STOCKFISH_PATH` (native), else
`process.execPath` + the `stockfish` package's `stockfish-19-lite-single.js` (add `stockfish` to the server's
dependencies). Env: `ANALYSIS_DEPTH` (16), `ENGINE_WORKERS` (1), `ENGINE_THREADS` (native only, default 2). A crashed
or timed-out process is killed and respawned; the request fails with an `EngineFailure` `Result` error.
The evaluator's `localEngine` is re-pointed at the pool (same `evaluate(epd)` contract via a thin adapter), so the
per-evaluation spawn disappears.
- *Alternatives*: keep spawn-per-eval (≈80–100 process starts per game, no PV) – rejected; Lichess cloud eval – does
  not know most game positions and is rate limited; analysing in the browser – needs the app open, which is the
  problem being solved.
- Cost: WASM lite single ≈ 0.3–1 s per position at depth 16 → ~1 min per game; native multi-thread ~10 s. Hence the
  60-day backlog window and on-demand older games.

### D2 Analysis model and storage
Pure functions in `apps/server/src/domain/analysis/`: `win-percent.ts`, `classification.ts` (thresholds per elo and
speed, tintin's constants), `accuracy.ts`, `think-time.ts`, `analysis-version.ts` (`ANALYSIS_VERSION = 1`, bumped
on any formula/depth change → re-queue). `%clk` parsing goes into `domain/pgn/pgn-game-moves.ts` (moves get an
optional `clockSeconds`). Speed from `game.timeClass` (already stored), base/increment from the PGN `TimeControl`.

Table `game_analysis` (migration `0004_game_analysis`): `game_id` PK → `game.id` (cascade), `version`, `status`
(`queued|analysing|done|failed`), `requested_at` (priority; null = backlog), `depth`, `engine`, `accuracy_white`,
`accuracy_black`, `my_blunders`, `my_mistakes`, `my_inaccuracies` (columns so the list needs no JSON parse),
`plies_json` (per-ply scores/best/pv/classification/clock), `flagged_json` (mistake facts), `error`, `updated_at`.
- *Why JSON for plies*: always read whole, never queried by ply; a `game_ply` table would be ~80 rows per game for no
  query benefit.
- *Why not reuse the `evaluation` table*: it is keyed by position, holds one score without PV and has precedence rules
  tuned for the builder; game analysis needs the PV at the game's position and a stable snapshot per version. The
  analyser *also* saves each position's score there (source `local`, depth) so the builder benefits for free – via
  `saveIfPreferred`, never overwriting deeper ones.

### D3 Mistake facts
Per flagged move (pure `domain/analysis/mistake-facts.ts` over engine output): a MultiPV-3 search at the position
before (alternatives within 5 win %, only-move ≥ 15), the sweep's PV after the move as the refutation, and the reason
from `mistakeReason` – **moved** from `apps/web/src/lib/mistake-reason.ts` + `material-balance.ts` to
`packages/domain/src/chess/` so web Train and the server share one implementation (web imports updated, tests move
with it). SAN conversion via `chess/position.ts` helpers. Piece list of the position ("White: king g1, rook f1, …")
is generated for prompts (tintin found it removes FEN mis-reads).

### D4 Coach model port and the `claude -p` adapter
Port `CoachModel` in `infrastructure/repositories/claude-cli-coach-model.ts`:
```ts
interface CoachModel {
  status(): Promise<'available' | 'missing' | 'signed-out'>;
  complete(prompt: string): Promise<Result<CoachAnswer, CoachFailure>>;            // summary, explanations
  chat(prompt: string, sessionId?: string): Promise<Result<CoachAnswer, CoachFailure>>; // --resume
}
interface CoachAnswer { readonly text: string; readonly sessionId?: string; readonly model?: string }
```
Implementation: `spawn(claudePath, ['-p', prompt, '--output-format', 'json', '--tools', '', '--strict-mcp-config',
...(model ? ['--model', model] : []), ...(sessionId ? ['--resume', sessionId] : [])], { env: withoutApiKey, cwd:
tmpdir })`, timeout 120 s (summary 180 s), parse `{ result, session_id, is_error, subtype, usage }`; detect the
`/login` sentinel, auth (401) and usage-limit markers → typed `CoachFailure` (`Missing | SignedOut | LimitReached |
Timeout | Failed`) with tintin's user-facing wording. `CLAUDE_PATH`, `COACH_MODEL` (optional) env. Prompt passed
as an argv element (no shell); prompts are < 10 kB so argv size is fine.
- *Why the CLI, not the API*: the user's subscription, no key to store – as tintin. The port keeps an API backend a
  one-file addition later.
- Fake: `infrastructure/testing/fake-coach-model.ts` (scripted answers, records prompts). Smoke: a stub script
  `smoke-tests/stubs/claude` that prints a canned JSON answer, passed via `CLAUDE_PATH`.

### D5 Prompts (copied/adapted from tintin, MIT – keep the notice in the prompt file header)
`domain/coach/prompts.ts` (pure, snapshot-tested), `COACH_PROMPT_VERSION = 1`:
- **Summary** = tintin `coach_summary_ai` role text verbatim minus the history/profile part, + `DATA_NOTICE`, + fenced
  facts from `game-facts.ts` (port of `_game_facts`: game line, reviewing side + accuracies, `_outcome_facts`
  ending reason from result + last SAN `#` + PGN `Termination`, average think time, `_strengths` (clean conversion,
  resilient defence, solid opening, high accuracy; *clean endgame* and *sacrifices* deferred), flagged moves worst
  first with `_time_note`).
- **Mistake explanation** = tintin `_compose_prompt` coach role ("concise chess coach… TRUST it… near-equal moves as a
  set of options… short paragraph"), with the question fixed to "Why is <move> a mistake, and what was better?",
  speed context line, decoded piece list of the before-position, engine facts in tintin's `_engine_facts` wording
  (best move + line, alternatives, criticality, classification + win-% drop + refutation, material outcome).
- **Chat** = same role + facts computed at the asked ply + the user's question; app-help/phone parts dropped.
- `clean-text.ts`: `_clean_text` + `_untrusted_block` port (control chars, `<>`, caps 40/120).

### D6 Background worker, queue and scheduler
- No job table: the queue is **derived** from state (`game` ⟕ `game_analysis` ⟕ `game_coach`), so it survives
  restarts and cannot drift. Priority = `requested_at` (set by the POST endpoints), then backlog newest first.
- `domain/services/background-worker.ts`: single loop, one job at a time, `kick()` wakes it, `stop()` drains; on
  error marks the item `failed` with `updated_at` (retried after 1 h). Analysis jobs always before coach jobs, so
  numbers appear fast and the CLI never competes with the engine for the CPU.
- `domain/services/sync-scheduler.ts`: checks once a minute; syncs when `autoSyncMinutes` have passed since start-up, the
  last sync or the minute it saw the setting change (Decided in verification: a one-minute poll of the settings, not a
  change callback from the settings manager: no new dependency, at most a minute late). Every check also kicks the
  worker, which is what retries failed analyses and coach texts after 1 h. Skips while a sync is running (synchronizer gets an in-flight guard, also protecting
  overlapping "Sync now").
- Wiring: started in `buildServer` (production only); `createTestApp` builds them without timers and tests call
  `worker.runUntilIdle()` / scheduler `tick()` with `virtual-time`. Both are stopped in `Server.close()`.
- *Alternative*: a persistent `job` table with leases – overkill for one process and one user.

### D7 Coach storage
Migration `0005_game_coach`: `game_coach_text` (`game_id`, `ply` – null for the summary –, `status`, `text`,
`model`, `prompt_version`, `requested_at`, `error`, `updated_at`; PK (game_id, ply)), `game_chat` (`game_id` PK,
`session_id`), `game_chat_message` (`id`, `game_id`, `ply`, `role`, `text`, `created_at`). Chat is persisted
(tintin keeps it in memory; here the server is long-lived and the user wants history).

### D8 HTTP and shared types
`packages/domain/src/games/`: `game-analysis.ts` (`GameAnalysisResponse`, `AnalysedPly`, `FlaggedMove`,
`MoveClassification`), `analysis-summary.ts` (list item part), `coach.ts` (`CoachStatus`, `ChatMessage`).
Routes in `application/http/games.ts` (`/:gameId/analysis`, `/:gameId/coach`, `/:gameId/chat`) and new
`application/http/analysis.ts` (`/api/analysis/status`). `GameListItem` gains optional `analysis` (additive).

### D9 Web
- `queries/game-analysis.ts` (+ `api/games.ts` calls); polling while `queued|analysing|pending|writing`.
- Game page layout (reuse `BoardLayout`/`SidePanel`): header line (opening, accuracy, badges) above the board;
  `components/games/eval-graph.tsx` (SVG, no chart lib) under the board; side panel tabs **Summary** (coach card) /
  **Mistakes** (list + explanation) / **Ask** (chat); move list gets annotation glyphs via a new optional
  `annotations` prop on `MoveList`.
- Markdown: tiny `lib/coach-markdown.tsx` (paragraphs, `**bold**`, `- ` bullets → React elements; never
  `dangerouslySetInnerHTML`) instead of a markdown dependency.
- Games table: new "Accuracy" column + error dot.

## Refactor plan (moving work to the backend)

1. **Engine pool** replaces `uci-local-engine.ts` (keep the `LocalEngine` interface as an adapter over the pool;
   its tests move to the pool with the existing `fake-uci-engine.mjs` extended for `multipv`/`pv`).
2. **Shared chess helpers** to `packages/domain/src/chess/`: `material-balance`, `mistake-reason`, engine-line
   SAN formatting (`lib/engine-line.ts` core), `to-score`/score types. Web re-imports; no behaviour change.
3. **PGN clocks** in `pgn-game-moves.ts`; Lichess export `clocks=true` (existing games keep no clocks; think time
   simply absent for them).
4. **Background infrastructure** (worker, scheduler, in-flight sync guard, `Server.close()` stopping them).
5. **Settings** additive fields `autoSyncMinutes`, `aiCoach`.
6. *Follow-up change, not here*: Train's "Background analysis in the browser" reads `game_analysis` instead (its
   positions = my flagged moves + ordinary positions), deleting `use-train-analysis`; builder/practice evaluate via
   the pool; cross-game insights ("recurring themes") over `game_analysis`.

## Risks / Trade-offs

- [WASM engine slow on a big backlog] → 60-day window, newest first, one worker; native `STOCKFISH_PATH` documented;
  `ENGINE_WORKERS` for more parallelism.
- [CPU contention with the dev machine] → one worker by default, low `Threads`; analysis pauses nothing else.
- [Claude CLI output/flags change] → adapter isolated behind the port, JSON parse failures map to `CoachFailure`,
  contract test against a recorded JSON fixture in `__fixtures__/`.
- [Subscription usage] → summaries only for the backlog window, max 5 explanations per game, inaccuracies on demand,
  texts cached by prompt version, `aiCoach` switch.
- [Prompt injection via usernames/headers] → fencing + cleaning, CLI with no tools/MCP, no shell.
- [LLM invents lines] → every number and line comes from facts; prompts forbid inventing; the deterministic facts are
  shown next to the text.
- [Win % / thresholds differ from Lichess/Chess.com numbers] → documented formulas, versioned (`ANALYSIS_VERSION`).
- [Background timers leak into tests] → started only in `buildServer`; tests drive `runUntilIdle` with virtual time.

## Migration Plan

Additive migrations `0004`, `0005`; nothing to backfill (the worker fills `game_analysis` on first start). Rollback:
the old code ignores the new tables. New env vars are optional.

## Open Questions

- Default `ENGINE_THREADS` / `ENGINE_WORKERS` on the user's 20-core machine (tune after measuring phase 1).
- Whether to add tintin's "clean endgame" and "sacrifice" strengths later (needs a phase heuristic and hanging-piece
  SEE; no spec change either way).

## Decided in verification

- Ports throw, not `Result`: `AnalysisEngine.analyse` and `CoachModel.complete/chat` throw (the coach a `CoachModelError` with a `reason`); the domain services map failures to typed errors (`domain/coach/ask-coach.ts`, the analyser's `search`), as the project's other ports do.
- Ports live with their implementation: `infrastructure/repositories/claude-cli-coach-model.ts`, `uci-analysis-engine.ts` (was `infrastructure/engine/uci-engine-pool.ts` + `engine-command.ts`).
- The worker and the sync scheduler are `application/tasks/`; `Job`/`JobSource` are in `domain/shared/background-job.ts`. Every scheduler check (once a minute) also kicks the worker: that is what retries failed work after 1 h and resumes paused coaching.
- Coach repository split into `sqlite-coach-text-repository` and `sqlite-game-chat-repository`; services return read models (`GameAnalysisView`, `GameCoachView`) mapped to DTOs in the routes.
- The analyser keeps the request marker (`requested_at`) across its saves, saves each searched position as a `local` evaluation (unless a preferred one is stored), and stores a crash as `failed`.
- Usage limit: the coach parks the text as `pending` and pauses for 30 min. A chat whose stored session the CLI no longer knows is retried once as a new conversation.
- Each game's analysis starts from a cleared engine hash (`ucinewgame` on every process before its next search, once per game), so a game's results don't depend on earlier searches. Native Stockfish with more than one thread is still not fully repeatable.
