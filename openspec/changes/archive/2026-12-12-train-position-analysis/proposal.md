# Proposal

## Why

When I fail a training position on `/train`, the feedback only says the grade and "Best move: Nf3": nothing tells me
what my move allows or how much it cost. And once a position ends I cannot explore it: no evaluation, no engine lines,
no free moves, like chess.com's "Analyze" offers after a puzzle.

## What Changes

- A failed position (Inaccuracy or Mistake) that is not an opening position gets an explanation in its feedback:
  - the scores: "Your move Ke2: -2.00 · Best Nf3: +0.50";
  - the engine's refutation of my move ("Refutation: 3…Qh4+ 4.g3 Qxe4+ …") with a "Show on board" button that opens
    it on the analysis board, one move at a time;
  - one plain-language reason when the engine's lines prove it: "Allows mate in 2", "Missed mate in 3",
    "Loses a knight", "Missed winning a rook" (and the other pieces, the exchange, pawns, material).
- Every finished position, solved or failed, gets an "Analyse" button that turns the session's board into an analysis
  board starting at the training position: eval bar, the engine's top 3 lines with scores (click one to play it), free
  moves for both sides, a move list with ←/→/Home/End, "Back to the position" and "Close analysis". "Next position"
  stays available.
- Both run on the browser engine, in the foreground (background game analysis waits). Web only: no endpoint, schema
  or storage change, no new dependency.

## Capabilities

### New Capabilities

### Modified Capabilities
- `position-training`: feedback after a position gains the mistake explanation and the "Analyse" button; new
  requirements for the explanation, its reason, the analysis board and its engine lines; the explanation's and the
  analysis board's searches are searches the user waits for, so background analysis yields to them.

## Complexity

**Level:** medium · web only, but a mode switch in the training board, two sequenced foreground engine searches, and
material/mate detectors over engine lines that must only claim what the lines prove.

## Evidence

Screenshots of a failed position's feedback (scores, reason, refutation), of the analysis board after "Show on board"
stepping through the refutation, and of the analysis board with its eval bar and three engine lines.
