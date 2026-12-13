# Proposal

## Why

My games only says where a game left my repertoire. I want what tintin's AI Chess Analysis gives me: every synced game
analysed by Stockfish (accuracy, blunders/mistakes/inaccuracies, eval graph) plus a Claude-written coach summary and a
plain-language explanation of each mistake, and a chat to ask "why is this bad?" about any position. Engine sweeps of
whole games and `claude -p` calls cannot run in the browser and should not need the app to be open, so this is the
moment to give the server its own engine, a background job runner and a scheduler: games get fetched, analysed and
coached automatically.

## What Changes

- **Server-side engine**: a long-lived UCI Stockfish pool on the server (native binary at `STOCKFISH_PATH`, else the
  bundled WASM build of the `stockfish` package run under Node), with multi-PV and principal variations. Replaces the
  spawn-per-evaluation local engine the evaluator uses today.
- **Game analysis** (new): each stored game of mine is swept at a fixed depth; every ply gets a White-view score,
  win %, best move and PV; my moves get a classification (best/good/inaccuracy/mistake/blunder) with thresholds scaled
  to my rating and the game's speed (tintin's formulas), a per-move accuracy and, when the PGN has clocks, the time
  spent. Each flagged move gets engine facts: best line, close alternatives, the refutation, a material/mate reason.
  Stored per game; versioned so a formula change re-analyses.
- **Coach** (new): a `claude -p` adapter (subscription, no API key, no tools, no MCP, untrusted fields fenced) writes,
  per analysed game, a summary (strength, the moments that mattered, one takeaway) and an explanation for each mistake
  and blunder; inaccuracies are explained on demand. A per-game chat answers questions about any ply, grounded in fresh
  engine facts, threaded with `--resume`, persisted. Prompts adapted from tintin (MIT).
- **Background work**: a sequential job runner (analysis first, then coach) over games of the backlog window, newest
  first; opening a game moves it to the front. A scheduler syncs every N minutes (setting, default 60, 0 = off) and
  kicks the runner after each sync.
- **My games UI**: accuracy and error counts per row ("Analysing…" while pending); the game page gets the accuracy
  header with badges, move list annotations, a win-% graph, the AI summary, the mistakes list with explanations and
  "Show on board", and the "Ask your coach" chat.
- **Lichess sync asks for clocks** (`clocks=true`) so think time is known for Lichess games too.
- **Settings**: auto-sync interval, AI coach on/off.
- Refactors: pure chess helpers used by both sides (win %, material, mistake reason, engine-line SAN) move from
  `apps/web/src/lib` to `packages/domain`; `%clk` parsing added to the PGN helpers.

## Capabilities

### New Capabilities
- `game-analysis`: engine analysis of stored games (sweep, classification, accuracy, think time, mistake facts),
  its storage, endpoints, background queue and engine requirements.
- `game-coach`: AI-written game summaries, mistake explanations and the per-game chat, their availability and
  safety rules.

### Modified Capabilities
- `game-sync`: Lichess export requests clocks; scheduled background sync.
- `game-review`: games table and game page show the analysis and the coach.
- `settings-and-onboarding`: auto-sync interval and AI coach settings.

## Complexity

**Level:** high · new server infrastructure (engine pool, job runner, scheduler, CLI subprocess adapter), two new
tables, new endpoints, a substantial game-page redesign. Shipped in four phases (see tasks.md), each green and usable.

## Evidence

Screenshots of the games table with accuracy/error columns, the game page with summary, mistakes, graph and a chat
exchange; server log of an automatic sync → analysis → coach run on a temp database with the smoke stubs.

## Out of scope

Moving the repertoire builder, practice and Train's browser background analysis to the server engine (follow-up
change: Train can then read this analysis instead of computing its own), cross-game insights/recurring themes, puzzles
from my mistakes, Anthropic API key / local-LLM backends, tablebase probing.
