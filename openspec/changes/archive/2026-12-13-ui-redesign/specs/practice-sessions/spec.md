## MODIFIED Requirements

### Requirement: Start session endpoint
The system SHALL start a session on `POST /api/practice/sessions` with optional `repertoireId`, `mode`
(`individual` | `lines-every-time` | `lines-once-per-session`), `all` (boolean) and `line` (UCI moves from the start
position), answering 201 with the first step; an unknown repertoire SHALL answer 404 `{error: "Repertoire <id> not
found"}` and an invalid body, including a `line` that is not legal from the start position, 400.

#### Scenario: Start over the default scope
- **WHEN** a session is started with an empty body
- **THEN** it practices every repertoire in the saved practice mode and the response is 201 with status `prompt`

#### Scenario: Unknown repertoire
- **WHEN** `repertoireId` names no repertoire
- **THEN** the response is 404 `{error: "Repertoire nope not found"}`

#### Scenario: Invalid mode
- **WHEN** `mode` is not one of the three modes
- **THEN** the response is 400

#### Scenario: Illegal line
- **WHEN** `line` is `["e2e4", "e2e4"]`
- **THEN** the response is 400 and no session is stored

### Requirement: Session scope
The system SHALL scope a session to one repertoire when `repertoireId` is given and to every repertoire otherwise,
queueing due moves across all scoped repertoires by incidence and switching board side per prompted repertoire. With
a `line`, only my moves played along the line or reachable after the position it reaches are queued: the due ones
(capped by the daily goal) without `all`, every one of them, due or not, with `all`.

#### Scenario: Every repertoire
- **WHEN** a white repertoire has 1.e4 and a black one has 1.e4 e5, both new, and no repertoire is given
- **THEN** the first prompt is in the black repertoire after `e2e4` with side black, and after answering it jumps to
  the white repertoire at the start position with side white

#### Scenario: Mode falls back to settings
- **WHEN** no mode is given
- **THEN** the session uses the `practiceMode` setting

#### Scenario: One line, every move
- **WHEN** a white repertoire holds `1.e4 e5 2.Nf3` and `1.e4 c5 2.Nc3`, all reviewed and due later, and a session
  starts with `line: ["e2e4", "e7e5"]` and `all: true`
- **THEN** it prompts `1.e4` and `2.Nf3` and never `2.Nc3`

#### Scenario: One line, due moves only
- **WHEN** in that repertoire only `2.Nf3` and `2.Nc3` are due and the session starts with `line: ["e2e4", "e7e5"]`
- **THEN** it prompts only `2.Nf3`

#### Scenario: Line outside the repertoire
- **WHEN** the line `["d2d4"]` is not in the repertoire
- **THEN** the session is created finished with nothing practised

### Requirement: Practice screen URL
The web app SHALL serve practice of one repertoire at `/openings/:id/practice?mode=&all=&line=&session=` as its
Practice tab, and across every repertoire at `/openings/practice?mode=&all=&session=`; it starts a session on load
(passing the saved mode when the URL has none, and the line when given), stores the new session id in `session`
(replacing history) and resumes that session on reload. Leaving a session returns to the repertoire overview, or home
for the review across every repertoire.

#### Scenario: Reload resumes
- **WHEN** the user reloads during a session
- **THEN** the same session continues from its current step

#### Scenario: Load failure
- **WHEN** the session cannot be started or resumed
- **THEN** a "This practice session can’t be opened" message offers to start a new session

#### Scenario: Practise a line
- **WHEN** the user opens `/openings/r1/practice?all=true&line=e2e4,e7e5`
- **THEN** the session is started with `repertoireId: "r1"`, `all: true` and `line: ["e2e4", "e7e5"]`

#### Scenario: Leave
- **WHEN** the user leaves a finished session of `r1`
- **THEN** `/openings/r1` opens
