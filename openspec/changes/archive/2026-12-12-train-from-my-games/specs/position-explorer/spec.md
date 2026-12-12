## MODIFIED Requirements

### Requirement: Engine evaluations
The system SHALL report evaluations from White's point of view with exactly one of `cp` or `mate`, a `depth`, an
optional `bestUci` and a `source` of `cloud`, `local`, `browser` or `train`, cached per position without expiry. A
`train` evaluation (recorded by Train's background analysis) SHALL serve Train only: the builder, autofill, coverage,
repertoire overview and the position evaluation endpoint treat a position whose only cached evaluation is `train` as
not evaluated (so the cloud, then the local engine, is asked for it), and any `cloud`, `local` or `browser`
evaluation replaces a `train` one whatever its depth.

#### Scenario: Cloud evaluation
- **WHEN** a position is evaluated and Lichess cloud-eval knows it
- **THEN** the evaluation of the first principal variation is cached with `source: cloud`

#### Scenario: Principal variation children
- **WHEN** a cloud evaluation with up to 5 principal variations is received
- **THEN** the position after each variation's first move is also cached at depth − 1, unless a deeper evaluation
  of it is already cached
- **AND** a mate score is decremented by one move when the mating side made that first move, and dropped when it
  becomes mate in 0

#### Scenario: Local engine fallback
- **WHEN** the cloud does not know the position and `STOCKFISH_PATH` is set
- **THEN** a local UCI engine evaluates it at depth 16 (30 s timeout, one at a time) with `source: local`

#### Scenario: Unknown position
- **WHEN** no evaluation can be obtained
- **THEN** the position is not asked again for 30 minutes

#### Scenario: Cloud unreachable
- **WHEN** the cloud is unreachable
- **THEN** the evaluation is undefined and a single warning is logged until the next success

#### Scenario: Only a train evaluation cached
- **WHEN** a position has only a depth-12 `train` evaluation cached and the builder asks for its evaluation
- **THEN** the cloud is asked for it, and its depth-40 cloud evaluation replaces the `train` one and is returned

#### Scenario: Cloud evaluation shallower than a train one
- **WHEN** a position has a depth-12 `train` evaluation cached and a cloud principal variation child arrives at depth 8
- **THEN** the cloud child replaces the `train` evaluation

#### Scenario: Train evaluation with nothing better
- **WHEN** a position has only a `train` evaluation cached and neither the cloud nor the local engine knows it
- **THEN** the builder, autofill and coverage get no evaluation for it, and the `train` evaluation stays cached

### Requirement: Browser evaluation recording
The system SHALL expose `POST /api/positions/evaluation` with `{ epd, cp?, mate?, depth, bestUci?, source? }`
storing a browser-computed evaluation for the normalised position and answering 200 with the evaluation now cached.
`source` is `browser` (the default) or `train`. A `browser` evaluation is stored (`source: browser`) unless a cached
`cloud`, `local` or `browser` evaluation is at least as deep; it always replaces a cached `train` one. A `train`
evaluation is stored (`source: train`) only when nothing is cached or a shallower `train` evaluation is: it never
replaces another source. A given `bestUci` MUST be a legal move in the position and is stored in standard UCI.

#### Scenario: Deeper browser evaluation
- **WHEN** the browser sends depth 40 and the cache holds depth 30
- **THEN** the browser evaluation replaces it and is returned

#### Scenario: Shallower browser evaluation
- **WHEN** the browser sends depth 12 and the cache holds depth 30
- **THEN** the cached evaluation is kept and returned

#### Scenario: Browser evaluation over a train one
- **WHEN** the browser sends depth 16 and the cache holds a depth-20 `train` evaluation
- **THEN** the browser evaluation replaces it and is returned

#### Scenario: Train evaluation of an unevaluated position
- **WHEN** the browser sends depth 12 with `source: train` and nothing is cached
- **THEN** it is cached with `source: train` and returned

#### Scenario: Train evaluation never replaces another source
- **WHEN** the browser sends depth 20 with `source: train` and the cache holds a depth-8 cloud evaluation
- **THEN** the cloud evaluation is kept and returned

#### Scenario: Invalid body
- **WHEN** both or neither of `cp` and `mate` are given, or `depth` is outside 1..245, or `epd`/`bestUci` are
  malformed, or `source` is neither `browser` nor `train`
- **THEN** the response is 400

#### Scenario: Illegal position
- **WHEN** the EPD is well-formed but not a legal position
- **THEN** the response is 400 with `{ "error": "Illegal position" }` and nothing is stored

#### Scenario: Illegal best move
- **WHEN** `bestUci` is well-formed but not a legal move in the position
- **THEN** the response is 400 with `{ "error": "Illegal move" }` and nothing is stored

#### Scenario: Castling best move
- **WHEN** `bestUci` is castling written king-to-rook (e.g. `e1h1`)
- **THEN** it is stored and returned in standard UCI (`e1g1`)

#### Scenario: Web client recording
- **WHEN** the in-browser engine reaches the recording depth at a position whose reported evaluation is shallower
- **THEN** the web app posts the evaluation once per position per session, ignoring failures
