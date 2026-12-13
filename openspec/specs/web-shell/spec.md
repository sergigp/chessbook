# web-shell Specification

## Purpose
The browser application frame: routes, the top bar with navigation and due count, the home dashboard, the shared
UI behaviours every screen relies on (dialogs, toasts, tabs, switches, steppers, progress and result bars), how the
client talks to the API, and how the built app is served and packaged as a container image.

## Requirements

### Requirement: Route table
The system SHALL serve these client routes inside the app shell: `/` home, `/onboarding`, `/openings` (opens the
first repertoire), `/openings/practice` (review across every repertoire; optional `mode`, `all`, `session`),
`/openings/:id` overview, `/openings/:id/build` (optional `line`), `/openings/:id/practice` (optional `mode`, `all`,
`line`, `session`), `/openings/:id/tree` (optional `line`), `/openings/:id/settings`, `/openings/:id/import`, `/games`
(optional `filter`, `side`), `/games/train`, `/games/:gameId`, `/settings` and `/dev/board`. Any other URL SHALL show
a "Page not found" screen inside the app shell, and an error thrown while rendering a screen SHALL show a "Something
went wrong" screen with the error message inside the app shell; both offer a "Back to home" action.

#### Scenario: Builder URL with a line
- **WHEN** the app links to the builder of repertoire `r1` at the line e2e4 e7e5
- **THEN** the URL is `/openings/r1/build?line=e2e4,e7e5`

#### Scenario: Builder URL without a line
- **WHEN** the line is empty
- **THEN** the URL is `/openings/r1/build` with no query

#### Scenario: Tree URL
- **WHEN** the app links to the tree of repertoire `r1` with the move line e2e4 c7c5 selected
- **THEN** the URL is `/openings/r1/tree?line=e2e4,c7c5`, and `/openings/r1/tree` with no line

#### Scenario: Practice URL with options
- **WHEN** the app links to practice of repertoire `r1` including non-due moves of the line e2e4
- **THEN** the URL is `/openings/r1/practice?all=true&line=e2e4`, omitting unset options

#### Scenario: Practice across every repertoire
- **WHEN** the app links to practice with no repertoire and `all`
- **THEN** the URL is `/openings/practice?all=true`

#### Scenario: Game URL
- **WHEN** the app links to the game `lichess:abc`
- **THEN** the URL is `/games/lichess%3Aabc`

#### Scenario: Train URL
- **WHEN** the app links to training from my games
- **THEN** the URL is `/games/train`

#### Scenario: Unknown URL
- **WHEN** the user opens `/foo`
- **THEN** the sidebar is shown with a "Page not found" screen and a "Back to home" button

#### Scenario: Screen render error
- **WHEN** a screen throws while rendering
- **THEN** the sidebar is shown with "Something went wrong", the error message and a "Back to home" button

### Requirement: Due count badge
The system SHALL show next to "Openings" in the sidebar the number of moves due for practice when it is above 0,
displayed as "99+" above 99, refreshing it every 60 seconds; when the overview cannot be loaded no badge is shown.

#### Scenario: Many due
- **WHEN** 150 moves are due
- **THEN** the Openings link shows "99+"

#### Scenario: Nothing due
- **WHEN** 0 moves are due
- **THEN** no badge is shown

### Requirement: Sound preference applied globally
The system SHALL mute or unmute every app sound according to the `sound` setting as soon as it is known or changes.

#### Scenario: Sounds off
- **WHEN** `sound` is false
- **THEN** no move, capture, check, correct, wrong or session-complete sound is played anywhere

### Requirement: API client error handling
The system SHALL treat every non-2xx API response as an error carrying the HTTP status and the server's `error`
message, or "Request failed (STATUS)" when there is none; responses read through a shared schema are validated
before use.

#### Scenario: Not found
- **WHEN** an API call returns 404 with `{"error": "Repertoire not found"}`
- **THEN** the caller receives an error with message "Repertoire not found" and status 404

### Requirement: Server error responses
The server SHALL answer uncaught errors under `/api` with status 500 (or the status of a deliberate HTTP error) and a
JSON body `{ "error": <message> }`.

#### Scenario: Unexpected failure
- **WHEN** a handler throws an unexpected error
- **THEN** the response is 500 with `{"error": "<message>"}`

### Requirement: Query caching defaults
The system SHALL cache server data for 30 seconds before considering it stale, retry a failed request once, and not
refetch when the window regains focus.

#### Scenario: Revisit a screen quickly
- **WHEN** the user returns to a screen within 30 seconds
- **THEN** cached data is shown without refetching

### Requirement: Dialogs
The system SHALL show dialogs as modal overlays (centered, or as a right-hand sheet) that take focus when opened,
return focus to the previously focused element when closed, and close on Escape, on a click outside the panel or
on the close button; Escape inside an open dialog does not reach other keyboard handlers.

#### Scenario: Escape closes
- **WHEN** a dialog is open and the user presses Escape
- **THEN** the dialog closes and board keyboard navigation does not react

### Requirement: Toasts
The system SHALL show short notices at the bottom centre with a neutral, success or danger tone, at most 3 at a
time (oldest dropped), each disappearing after 3.5 seconds by default, optionally with an action button that runs
and dismisses the toast.

#### Scenario: Undo action
- **WHEN** a toast with an "Undo" action is shown and the user clicks Undo
- **THEN** the action runs and the toast disappears

#### Scenario: Fourth toast
- **WHEN** a fourth toast is shown while three are visible
- **THEN** the oldest is removed

### Requirement: Tabs and segmented controls keyboard
The system SHALL let tabs and segmented option groups be changed by click and, when focused, by ← and → (wrapping
around), moving focus to the newly selected option without triggering board navigation.

#### Scenario: Arrow through options
- **WHEN** the last segment is selected and focused and the user presses →
- **THEN** the first segment becomes selected and focused

### Requirement: Shared value displays
The system SHALL show progress bars with values clamped to 0–100% (non-numbers as 0) and the rounded percentage by
default, and win/draw/loss bars with whole percentages summing to 100 (largest remainder), labelling only segments
of at least 12% and saying "No games" when there are none.

#### Scenario: WDL rounding
- **WHEN** results are 1 White win, 1 draw, 1 Black win
- **THEN** the bar shows 34%, 33%, 33%

#### Scenario: Narrow segment
- **WHEN** results are 60 / 5 / 35
- **THEN** the draw segment is drawn without a label

### Requirement: Number steppers
The system SHALL step numeric values by 1 between a minimum and maximum, disabling − at the minimum and + at the
maximum or when incrementing is not allowed.

#### Scenario: At minimum
- **WHEN** the value equals the minimum
- **THEN** the − button is disabled

### Requirement: Reduced motion
The system SHALL disable CSS transitions and animations when the operating system requests reduced motion.

#### Scenario: Reduced motion on
- **WHEN** the browser reports `prefers-reduced-motion: reduce`
- **THEN** UI transitions run instantly

### Requirement: Single-process serving of the built app
The system SHALL, when the web app has been built, serve it from the API server on the same port: existing static
files are served as-is and any other GET path falls back to the app's `index.html`, so client routes can be
reloaded. The server listens on `HOST` (default 127.0.0.1) and `PORT` (default 4317) and stores data in
`DATABASE_PATH` (default `data/chessbook.sqlite` at the repo root), creating its folder if needed.

#### Scenario: Reload a client route
- **WHEN** the browser reloads `/repertoires/r1/build` against the server
- **THEN** the app's `index.html` is returned and the route renders

### Requirement: Container image
The system SHALL build a container image that runs the server with the built web app on port 4317 bound to
0.0.0.0, keeps the SQLite database under the `/data` volume, uses the bundled Stockfish binary for server-side
evaluations, runs as root unless `PUID`/`PGID` are given (then it takes ownership of `/data` and drops to that
user), and forwards signals through an init process.

#### Scenario: Run with a host user
- **WHEN** the container starts with `PUID=1000 PGID=1000` and a root-owned `/data` mount
- **THEN** `/data` is chowned to 1000:1000 and the server runs as that user

### Requirement: Release pipeline
The system SHALL, on pushes to `main`, `vX.Y.Z` tags and manual runs, run the full check suite and then publish a
multi-architecture (amd64, arm64) image to the GitHub container registry tagged `edge` and `sha-<short>` for main
pushes, `latest`, `X.Y.Z` and `X.Y` for version tags, and `sha-<short>` only for manual runs.

#### Scenario: Version tag
- **WHEN** tag `v1.2.3` is pushed and checks pass
- **THEN** the image is published as `latest`, `1.2.3` and `1.2`

#### Scenario: Checks fail
- **WHEN** `pnpm check` fails
- **THEN** no image is built or published

### Requirement: Theme applied globally
The system SHALL show the whole app in the dark or the light palette according to the `theme` setting as soon as
it is known or changes, using the dark palette while settings load or when they cannot be loaded. The board
colours are the same in both themes.

#### Scenario: Saved light theme
- **WHEN** the stored `theme` is `light` and the user opens any screen
- **THEN** the app is shown in the light palette

#### Scenario: Settings unavailable
- **WHEN** settings are still loading or failed to load
- **THEN** the app is shown in the dark palette

### Requirement: Sidebar
The system SHALL show on every screen a sidebar with the "chessbook" logo linking home (named "Chessbook home") and a
"Main" navigation with Home, Openings and My games, and Settings at the bottom; the link of the current section is
marked as the current page. There is no breadcrumb and no theme button in the shell.

#### Scenario: Sections
- **WHEN** the user is on `/openings/r1/tree`, `/games/train` or `/`
- **THEN** Openings, My games or Home respectively is the current link, and Home is not current on other sections

#### Scenario: Navigate to my games
- **WHEN** the user clicks "My games"
- **THEN** `/games` opens and My games is the current link

#### Scenario: Narrow window
- **WHEN** the window is narrower than 640 px
- **THEN** the sidebar is laid out as a strip above the screen instead of a column beside it

### Requirement: Brand
The system SHALL name the app "chessbook" in the sidebar and "Chessbook" in the document title, with no "local"
suffix anywhere in the UI.

#### Scenario: Title
- **WHEN** any screen is open
- **THEN** the document title is "Chessbook" and the sidebar wordmark reads "chessbook"

### Requirement: Old URLs redirect
The system SHALL replace each URL of the old layout (`/repertoires/:id` and its `/build`, `/browse`, `/settings`,
`/import` pages, `/tree`, `/practice`, `/train`) with its new URL, keeping the other query parameters and leaving no
history entry for the old URL.

#### Scenario: Old repertoire pages
- **WHEN** the user opens `/repertoires/r1`, `/repertoires/r1/browse`, `/repertoires/r1/settings` or
  `/repertoires/r1/import`
- **THEN** the URL becomes `/openings/r1`, `/openings/r1/tree`, `/openings/r1/settings` or `/openings/r1/import`

#### Scenario: Old tree without a repertoire
- **WHEN** the user opens `/tree`
- **THEN** the URL becomes `/openings`

#### Scenario: Old builder link
- **WHEN** the user opens `/repertoires/r1/build?line=e2e4`
- **THEN** the URL becomes `/openings/r1/build?line=e2e4` without a history entry for the old URL

#### Scenario: Old tree link
- **WHEN** the user opens `/tree?repertoire=r1&line=e2e4,c7c5`
- **THEN** the URL becomes `/openings/r1/tree?line=e2e4,c7c5`

#### Scenario: Old practice link
- **WHEN** the user opens `/practice?repertoireId=r1&mode=individual&session=s1`
- **THEN** the URL becomes `/openings/r1/practice?mode=individual&session=s1`

#### Scenario: Old practice link for every repertoire
- **WHEN** the user opens `/practice?all=true`
- **THEN** the URL becomes `/openings/practice?all=true`

#### Scenario: Old train link
- **WHEN** the user opens `/train`
- **THEN** the URL becomes `/games/train`

### Requirement: Home today header
The system SHALL head the home screen with "Today" and a line "Daily goal reached · N-day streak" once moves
practised today reach the daily goal, otherwise "P of G moves practised today · N-day streak", using goal 10 and 0
while the practice overview is unavailable.

#### Scenario: Goal reached
- **WHEN** 12 moves were practised today with a goal of 10 and a 3-day streak
- **THEN** the line reads "Daily goal reached · 3-day streak"

#### Scenario: Goal pending
- **WHEN** 4 of 10 moves were practised today with no streak
- **THEN** the line reads "4 of 10 moves practised today · 0-day streak"

### Requirement: Home opening review card
The system SHALL show an "Opening review" card: with moves due, "N moves due", the due moves of White and Black
repertoires ("White openings N", "Black openings N"), a "Daily goal P / G" bar and a "Review N moves" link to
`/openings/practice`; with nothing due and moves saved, "All caught up" with the next due time and "Practice anyway"
to `/openings/practice?all=true`; with no saved move, "Build your first lines" with "Start building".

#### Scenario: Moves due
- **WHEN** 54 moves are due in White repertoires and 39 in Black ones, 10 of 10 practised today
- **THEN** the card reads "93 moves due", "White openings 54", "Black openings 39", "Daily goal 10 / 10" and links
  "Review 93 moves" to `/openings/practice`

#### Scenario: Caught up
- **WHEN** nothing is due, moves are saved and the next review is in 2 days
- **THEN** the card reads "All caught up" and "Next review due in 2 days." with "Practice anyway"

#### Scenario: Nothing saved
- **WHEN** no repertoire has a saved move
- **THEN** the card reads "Build your first lines" and "Start building" opens the builder of the first repertoire
  (White first), or `/openings` when there is none

### Requirement: Home train card
The system SHALL show a "Train from my games" card with the positions ready to train ("N positions"), "Moments from
your last M games where a better move existed.", links "Left the repertoire early" (N games, to
`/games?filter=mistake`) and "Opponent moves with no answer" (N gaps, to `/games?filter=gap`), the training streak and a
"Start training" link to `/games/train`; with no username configured it invites to connect an account in Settings.

#### Scenario: Games synced
- **WHEN** 378 positions are ready from 100 games, 42 games left the repertoire and 41 hit a gap
- **THEN** the card shows "378 positions", "42 games" and "41 gaps" with their links

#### Scenario: No account
- **WHEN** neither a Chess.com nor a Lichess username is set
- **THEN** the card reads "Connect a Chess.com or Lichess account to train from your games." with a link to
  `/settings`

### Requirement: Home repertoire rows
The system SHALL list under "Repertoires" (with an "All openings" link to `/openings`) one row per repertoire, White
first, linking to its overview with its side icon, name, saved move count ("N moves", or "Not started"), "Coverage
X%" ("Calculating…" while unknown, 0% when not started), "Mastered X%" and "N due" when moves are due; skeleton rows
show while loading.

#### Scenario: Started repertoire
- **WHEN** a repertoire has 72 saved moves, 54 due, coverage 0.55 and mastery 0.36
- **THEN** its row shows "72 moves", "Coverage 55%", "Mastered 36%" and "54 due" and links to `/openings/<id>`

### Requirement: Home recent games
The system SHALL list under "Recent games" (with an "All games" link to `/games`) the 4 most recently played synced
games, each with opponent and rating, result ("Won", "Lost", "Draw"), where it left the book and the date, linking to
its game page; with no synced game it says "No games synced yet." with a link to `/games`.

#### Scenario: Recent mistake
- **WHEN** the latest game, lost on Dec 9 to anurag1272 (1159), left the repertoire with 2…e6 instead of 2…g6
- **THEN** its row reads "anurag1272 1159", "Lost", "You played 2…e6, repertoire says g6" and "Dec 9"
