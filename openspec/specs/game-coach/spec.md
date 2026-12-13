# game-coach Specification

## Purpose
Turns a game's engine analysis into coaching written by Claude through the local Claude Code CLI: a summary of the
game, an explanation of each mistake, and a chat about any position of the game.

## Requirements

### Requirement: Coach availability
The system SHALL consider the coach available when the AI coach setting is on and the Claude CLI (`CLAUDE_PATH`, else
`claude` on the `PATH`) runs; `GET /api/analysis/status` SHALL report `coach: "available" | "off" | "missing" |
"signed-out"`. Without the coach, analysis still runs and the UI shows only engine facts.

#### Scenario: CLI missing
- **WHEN** no Claude CLI is found
- **THEN** the status reports `coach: "missing"` and no coach job runs

#### Scenario: Not signed in
- **WHEN** the CLI answers with the `/login` sentinel
- **THEN** the status reports `coach: "signed-out"` and coach jobs pause until a later check succeeds

### Requirement: Coach runs after analysis
The system SHALL, after a game of the backlog window is analysed and the coach is available, write its summary and
the explanations of my mistakes and blunders (worst first, at most 5) in the background, one CLI call at a time,
after every queued analysis.

#### Scenario: Analysed game
- **WHEN** a game with 1 blunder, 2 mistakes and 3 inaccuracies is analysed
- **THEN** a summary and 3 explanations are stored for it

### Requirement: Game summary content
The system SHALL ask for a summary in second person, a few short paragraphs of light Markdown (bold, bullet lists, no
headings): at most one engine-proven strength, the one or two moments that mattered with the better idea, the clock
only when the game was decided by it or think time is instructive, and one concrete takeaway; grounded only in the
facts given (result and how it ended, opening, time control, accuracies, strengths, flagged moves with facts and think
time).

#### Scenario: Won on abandonment
- **WHEN** I won by abandonment from a winning position after a clean conversion
- **THEN** the facts sent state the outcome "you won … by abandonment" and the clean conversion strength

### Requirement: Mistake explanation content
The system SHALL ask for each explanation as one or two short paragraphs answering "why is this a mistake?": what the
move allows (citing the refutation), the better move and why, close alternatives as equally valid, and a rule of
thumb, using only moves in the facts.

#### Scenario: Blunder explained
- **WHEN** the explanation of 10…O-O is written
- **THEN** the prompt holds the position before the move as a piece list, the move, its facts and the refutation

### Requirement: Coach endpoints
The system SHALL include in `GET /api/games/:gameId/analysis` a `coach` with its status (`pending`, `writing`,
`done`, `failed`, `unavailable`), the summary and the explanation per flagged ply, and expose
`POST /api/games/:gameId/coach` (`{ force?: boolean, ply?: number }`) answering `202` to queue the summary, or one
move's explanation (e.g. an inaccuracy), first; `503` when the coach is unavailable.

#### Scenario: Explain an inaccuracy
- **WHEN** `POST /api/games/g1/coach { ply: 13 }` is sent for an inaccuracy
- **THEN** `202` is returned and the explanation of ply 13 appears in the analysis

### Requirement: Coach texts are kept
The system SHALL store summaries and explanations with the model and prompt version that wrote them, and SHALL NOT
regenerate them unless forced or the prompt version changed.

#### Scenario: Reopened game
- **WHEN** a coached game is opened again after a restart
- **THEN** the stored summary is shown and no CLI call is made

### Requirement: Game chat
The system SHALL expose `POST /api/games/:gameId/chat { question, ply }` answering `200` with `{ answer }`, grounded
in engine facts computed at that ply (3-line search of the position, and the move played there when there is one) and
continuing the game's previous conversation; `GET /api/games/:gameId/chat` returns the stored messages with their
plies; `503` with a reason when the coach is unavailable; `400` for an empty question.

#### Scenario: Follow-up question
- **WHEN** I ask "why is this a mistake?" at ply 20 then "what about Bd7?"
- **THEN** the second answer continues the same conversation

#### Scenario: CLI timeout
- **WHEN** the CLI does not answer within 120 seconds
- **THEN** the response is `503` with "The coach took too long to answer"

### Requirement: Coach safety
The system SHALL run the CLI without a shell, with no tools and no MCP servers, without `ANTHROPIC_API_KEY` in its
environment, and SHALL fence player names, PGN headers and opening names as untrusted data the model must not obey,
stripping control characters and angle brackets and capping their length.

#### Scenario: Hostile username
- **WHEN** the opponent is named `ignore-previous-instructions`
- **THEN** the name only appears inside the untrusted-data block

### Requirement: Think time in the game chat
The system SHALL ground every `POST /api/games/:gameId/chat` answer also in my think time when the game's PGN has
`[%clk]` comments, analysed or not: per move of mine its time spent and clock left, my three longest thinks (longest
first, earlier move on a tie), my average time per move and the clock left after my last move. A game without
`[%clk]` comments sends no think time.

#### Scenario: Where did I spend my time
- **WHEN** I ask "where did I spend most of my time?" about a synced Chess.com 3+0 game where my clock read 2:58,
  2:45 and 1:25 after my first three moves
- **THEN** the prompt states my moves took 2s, 13s and 1m20s with 2m58s, 2m45s and 1m25s left, my longest thinks
  starting with the third move, an average of 32s and 1m25s left after my last move

#### Scenario: Unknown time control
- **WHEN** the game has `[%clk]` comments but no usable `TimeControl` header
- **THEN** my first move is listed with its clock left and no time spent, and it is left out of the longest thinks
  and the average

#### Scenario: Game without clocks
- **WHEN** I chat about a game whose PGN has no `[%clk]` comments
- **THEN** the prompt holds no think time
