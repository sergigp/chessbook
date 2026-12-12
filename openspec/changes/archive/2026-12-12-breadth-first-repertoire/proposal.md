# Proposal

## Why

I prefer knowing the first moves of an opening against the opponent's most frequent replies over knowing 15 moves of
a few lines. Today autofill is depth-first (a call capped by the 40-lookup budget leaves one deep line and empty
siblings), the builder keeps auto-playing the most likely reply down one line, and nothing says when a line is deep
enough.

## What Changes

- New **line depth** setting (`lineDepth`, moves, integer 1–60; 60 = "No limit"), global default **10**, presets 5,
  7, 10, 12, 15 and No limit, overridable per repertoire like the coverage threshold (`PATCH` `lineDepth` or `null`).
  Positions reached after 2 × depth plies or more are not needed: they are never gaps and count as covered.
- The depth applies, together with the coverage threshold, to gaps, coverage, the biggest gap, the gaps endpoint,
  the browse "Gaps" filter, the builder labels and callouts, autofill, game-review gap detection and the coverage
  memoisation version. It applies to existing repertoires at once (coverage can only stay or rise).
- Overview: `lineDepth` and `ownLineDepth` in the overview response; the coverage note reads "…in at least 1 in N
  games, up to move M" (no "up to" with No limit).
- Autofill fills **breadth-first**: one queue of positions to fill, highest incidence first, seeded with every gap
  (or the one asked for); it stops at the depth instead of 24 plies.
- Builder: after saving or continuing my move it stays on the opponent-turn panel; it auto-plays a reply only when
  exactly one reply "Needs a move". → / End still step to the most likely reply needing a move. Replies and own
  positions past the depth read "Optional" / "past your line depth".
- Trim also removes non-manual subtrees played from positions past the line depth (same dry run and confirmation).
- Practice complete-lines modes stop extending a line at the depth (never before the pending move itself).
- One additive migration: `repertoire.line_depth`, and the cached coverage analyses are dropped (recomputed).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `settings-and-onboarding`: `lineDepth` field, default, range, presets and its Settings control.
- `repertoire-management`: per-repertoire line depth, overview fields and note, depth in the incidence walk,
  coverage, gaps and memoisation, repertoire settings picker.
- `repertoire-builder`: breadth-first autofill bounded by the depth, trim past the depth, opponent-turn panel and
  auto-reply rules, depth-aware labels and callout.
- `practice-sessions`: complete-lines plans end at the depth.
- `game-review`: a novelty past the depth is not a gap.

## Complexity

**Level:** medium · touches the core analysis walk, autofill's algorithm and the builder flow on both sides, but each
piece is small and follows the existing coverage-threshold pattern.

## Evidence

- Screenshots: Settings "Line depth" card; the repertoire overview note "…up to move 10"; the builder staying on the
  opponent-turn panel after saving a move, with a reply labelled "Optional" past the depth.
- `curl` of `GET /api/repertoires/:id/overview` showing `lineDepth`, and of a breadth-first autofill call
  (`added`, then the tree showing siblings filled before depth).
- The smoke run output including the changed `builder.spec.ts` and `settings.spec.ts`.
