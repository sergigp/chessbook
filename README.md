# Chessbook local

A local clone of [chessbook.com](https://chessbook.com): build your White and Black opening repertoires from real
games at your rating, find the gaps, drill them with spaced repetition and check your online games against them.

## Run

```bash
pnpm install
pnpm start          # builds the web app and serves everything on http://127.0.0.1:4317
pnpm dev            # development: API on :4317, Vite on http://localhost:5173
```

Configuration lives in `.env.local` (gitignored):

| Variable | Purpose |
|---|---|
| `LICHESS_TOKEN` | Lichess personal token (no scopes needed). Required for rating-band stats, Lichess games and studies. |
| `CHESSCOM_USERNAME` / `LICHESS_USERNAME` | Pre-fill your usernames before onboarding (also editable in Settings). |
| `STOCKFISH_PATH` | Optional native Stockfish binary for server-side evals and game analysis (the bundled WASM Stockfish otherwise, slower). |
| `ANALYSIS_DEPTH` | Depth of the background game analysis, 1–30, default 16. |
| `ENGINE_WORKERS` / `ENGINE_THREADS` | Engine processes (1–8, default 1) and threads per native process (1–64, default 2). |
| `CLAUDE_PATH` | Claude Code CLI used by the AI coach, default `claude` on the `PATH`. It runs on your Claude subscription (sign in with `claude` once); turn the coach off in Settings. |
| `COACH_MODEL` | Optional `--model` for the coach (the CLI's default otherwise). |
| `DATABASE_PATH` | SQLite file, default `data/chessbook.sqlite`. Back this file up: it holds your repertoires and reviews. |
| `WEB_DIST_DIR` | Built web app to serve, default `apps/web/dist` (served only if it exists). |
| `LICHESS_EXPLORER_URL` / `LICHESS_API_URL` / `CHESSCOM_API_URL` | Base URLs of the external services; only change them to point at local stubs (browser tests). |

## Hosting (this machine, systemd)

Production runs as a systemd user service from its own clone, separate from the development checkout, and follows
`origin/main` by itself. `pnpm dev` (4317/5173, `data/`) stays free for trying changes before merging.

| What | Where |
|---|---|
| Releases | `~/apps/chessbook/releases/<sha>`, `current` links the live one (bare clone in `repo.git`, build logs in `logs/`) |
| Configuration | `~/.config/chessbook/env`: the variables above, `PORT=4320` |
| Database | `~/.local/share/chessbook/chessbook.sqlite`, a backup before every deploy in `backups/` (last 10) |
| Units | `chessbook.service`, `chessbook-update.timer` (every 5 minutes) + `chessbook-update.service` (`deploy/`) |

Setup, once: `sudo apt install stockfish`, `loginctl enable-linger`, then `deploy/install.sh` (fill in `LICHESS_TOKEN`
in the env file it creates). From other devices: `tailscale serve --bg 4320`.

Every 5 minutes `deploy/deploy.sh` fetches `main`; when it has not moved nothing else happens. A new commit is
installed and built in its own release folder while the running one keeps serving, then the database is backed up,
`current` switched and the service restarted (a second or two). If it does not answer `/api/settings` within a
minute, the previous release and database come back and that commit is skipped until `main` moves again.

```bash
journalctl --user -u chessbook -u chessbook-update -f   # logs and deploys
systemctl --user start chessbook-update                  # deploy now
```

## Screens
A sidebar with four sections:
- **Home** (`/`): today's goal and streak, the opening review and game training cards, repertoires, recent games.
- **Openings** (`/openings`): a repertoire switcher with Overview (`/openings/:id`), Build, Practice and Tree tabs
  (`/openings/:id/build|practice|tree`), per-repertoire settings and import (`/openings/:id/settings|import`), and
  review across every repertoire (`/openings/practice`).
- **My games** (`/games`): every synced game and where it left your repertoire, one page per game (`/games/:gameId`)
  and training (`/games/train`).
- **Settings** (`/settings`): rating, repertoire building, practice, board and appearance (theme), accounts.

## Features
- Builder with Lichess stats for your rating band, master share, engine eval, `?!` / `?` / hidden-gem badges, plans,
  model games, opponent reply auto-played when only one still needs a move.
- Coverage ("% complete"), biggest gaps and autofill (effectiveness / soundness / learnability), down to a line depth
  (default 10 moves, overridable per repertoire); autofill fills breadth-first, most frequent positions first.
- Spaced-repetition practice (FSRS): individual moves or complete lines, hints, re-asked mistakes, daily goal, streak.
- Chess.com + Lichess game sync: opening mistakes, unprepared opponent moves, build a repertoire from the moves
  you actually play.
- Train: positions from your last 100 games (blunders, missed chances, ordinary positions, opening deviations),
  analysed in the browser and drilled with spaced repetition.
- Game analysis on the server: every game of the last 60 days (and any game you open) is analysed with Stockfish in
  the background: accuracy, blunders / mistakes / inaccuracies, a win-% graph and the engine facts behind each
  mistake. Games are synced every hour by default (Settings).
- AI coach (Claude Code CLI, `claude -p`): a summary of each analysed game, an explanation of each mistake and a chat
  about any position of the game. Prompts adapted from
  [tintin's chess analysis](https://github.com/Chess-analysis-mcp/tintins-chess-analysis) (MIT).
- PGN / Lichess study import, PGN export.

## Development
`pnpm check` runs typecheck, lint and tests. `scripts/run-tests.sh --all` runs every suite with compact output, the
same way CI does (`--lint`, `--unit`, `--web`, `--e2e`, `--coverage`, `--ci`; see `--help`). `--mutation` runs
mutation testing (StrykerJS) of the domain code, incrementally; slow, so not part of `--all`/`--ci` (weekly CI job).
Architecture and the original spec are in `PLAN.md`; conventions in `CLAUDE.md`.
