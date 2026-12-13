# Proposal

## Why

Asking the coach chat "where did I spend most of my time?" gets no useful answer: the chat prompt carries no clock
data at all. The Chess.com (and Lichess) games already arrive with `[%clk]` comments in their PGN and the analysis
already derives think time per move, so the timestamps are fetched; they just never reach the chat.

## What Changes

- The game chat prompt gains a think-time block for the game's clocked moves of mine: time spent and clock left per
  move, my three longest thinks, my average per move and the clock left after my last move.
- It is computed from the stored PGN, so it is there before the game is analysed too, for both Chess.com and Lichess.
- A game without `[%clk]` comments gets no block (the prompt is unchanged).
- The end-of-game summary and mistake explanations are unchanged (no prompt version bump, no regeneration).

## Capabilities

### New Capabilities

### Modified Capabilities
- `game-coach`: adds a requirement: the game chat is grounded in my think time per move.

## Complexity

**Level:** low · one pure formatting function plus one extra line in the chat prompt assembly, server only.

## Evidence

A terminal session: the chat prompt sent to a stand-in Claude CLI for a synced Chess.com game, showing the think-time
block.
