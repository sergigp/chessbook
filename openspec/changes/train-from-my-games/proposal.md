# Proposal

## Why

Puzzle trainers give away that every position hides a tactic, while real games mostly need "a good move". Training
on positions from my own recent games, mixed so I never know which kind I am looking at (my blunders, chances I
missed, ordinary positions, opening deviations), and repeating the failed ones with spaced repetition, trains what my
games actually ask of me.

## What Changes

- New "Train" section (`/train`, top-bar link "Train"): sessions of up to 10 positions from my last 100 synced games,
  mixed about 30% blunders, 20% missed chances, 30% ordinary positions and 20% opening deviations, without saying
  which kind; a streak of consecutive solved positions.
- Each position starts one ply early and animates the opponent's last move; I must play a good move (within 5% win
  chance of the best, or the repertoire move for opening deviations); forcing lines continue for up to 3 of my moves
  while my move is the only good one. Feedback Best / Good / Inaccuracy / Mistake, then the best move, what I played
  in the game (opponent, date, time control) and a link to the game.
- Background analysis in the browser: while the app is open, the browser Stockfish evaluates the positions of my
  recent games (newest first, resumable, yielding to any other engine use), stores the evaluations through the
  existing browser-evaluation endpoint and the forcing lines through a new one; the Train screen shows
  "Analysed n/m games" and positions appear as games finish. Lichess `%eval` annotations skip engine work.
- Server-side selection: win-chance drops (Lichess formula) over stored evaluations classify positions; named
  thresholds; decided positions and trivial ones (single legal move, recapture) are ignored.
- Spaced repetition per position with the FSRS scheduler Practice uses: failed positions return the next day, solved
  ones fade out.
- New endpoints `GET /api/train/overview`, `POST /api/train/sessions`, `POST /api/train/answers`,
  `POST /api/train/lines`; one additive migration (`train_line`, `train_card`, `train_review_log`).
- Lichess sync asks for evals (`evals=true`) so annotated games carry `%eval`.

## Capabilities

### New Capabilities

- `position-training`: analysis of recent games into training positions, their selection, sessions, grading,
  spaced repetition and the Train screen.

### Modified Capabilities

- `web-shell`: the route table gains `/train` and the top bar gains the "Train" link.
- `game-sync`: the Lichess game export requests evals.

## Complexity

**Level:** high · new end-to-end feature on both sides: a browser background job on the shared engine (priority and
multi-PV added to the adapter), win-chance classification, a migration, four endpoints and a multi-step puzzle UI.

## Evidence

- Screenshots of the Train screen: analysis progress, a position mid-puzzle (opponent's last move shown), the
  feedback panel after a correct and after a wrong move (best move, game details, link).
- The smoke run output including the new `train.spec.ts`.
