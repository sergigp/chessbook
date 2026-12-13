# Spec Delta

## MODIFIED Requirements

### Requirement: Route table
The system SHALL serve these client routes inside the app shell: `/` home, `/onboarding`, `/repertoires/:id`
repertoire overview, `/repertoires/:id/build` builder (optional `?line=` of comma-separated UCI moves),
`/repertoires/:id/browse` (redirects to `/tree?repertoire=<id>`), `/repertoires/:id/settings` (repertoire screen),
`/repertoires/:id/import`, `/tree` repertoire tree (optional `repertoire` and `line` query parameters), `/practice`
(optional `repertoireId`, `mode`, `all` query parameters), `/train` (training positions from my games), `/games`,
`/settings` and `/dev/board` (board and UI kit demo). Any other URL SHALL show a "Page not found" screen inside the
app shell, and an error thrown while rendering a screen SHALL show a "Something went wrong" screen with the error
message inside the app shell; both offer a "Back to home" action.

#### Scenario: Builder URL with a line
- **WHEN** the app links to the builder of repertoire `r1` at the line e2e4 e7e5
- **THEN** the URL is `/repertoires/r1/build?line=e2e4,e7e5`

#### Scenario: Builder URL without a line
- **WHEN** the line is empty
- **THEN** the URL is `/repertoires/r1/build` with no query

#### Scenario: Tree URL
- **WHEN** the app links to the tree of repertoire `r1` with the move line e2e4 c7c5 selected
- **THEN** the URL is `/tree?repertoire=r1&line=e2e4,c7c5`, omitting unset parameters (`/tree` with neither)

#### Scenario: Practice URL with options
- **WHEN** the app links to practice for repertoire `r1` including non-due moves
- **THEN** the URL is `/practice?repertoireId=r1&all=true`, omitting unset options

#### Scenario: Train URL
- **WHEN** the app links to the Train section
- **THEN** the URL is `/train`

#### Scenario: Unknown URL
- **WHEN** the user opens `/foo`
- **THEN** the top bar is shown with a "Page not found" screen and a "Back to home" button

#### Scenario: Screen render error
- **WHEN** a screen throws while rendering
- **THEN** the top bar is shown with "Something went wrong", the error message and a "Back to home" button

### Requirement: Top bar
The system SHALL show on every screen a top bar with the "chessbook local" logo linking home, a breadcrumb area
that screens fill, main navigation links Practice, Train, Tree, My games and Settings, the current one highlighted,
and a theme toggle button after them.

#### Scenario: Navigate to settings
- **WHEN** the user clicks "Settings" in the top bar
- **THEN** `/settings` opens and the Settings link is marked active

#### Scenario: Navigate to my games
- **WHEN** the user clicks "My games" in the top bar
- **THEN** `/games` opens, the My games link is marked active and the breadcrumb reads "Home › My games"

#### Scenario: Navigate to the tree
- **WHEN** the user clicks "Tree" in the top bar
- **THEN** `/tree` opens, the Tree link is marked active and the breadcrumb reads "Home › Tree"

#### Scenario: Navigate to train
- **WHEN** the user clicks "Train" in the top bar
- **THEN** `/train` opens, the Train link is marked active and the breadcrumb reads "Home › Train"

#### Scenario: Narrow window
- **WHEN** the window is narrower than 640 px
- **THEN** the wordmark and breadcrumb are hidden

#### Scenario: Toggle in the top bar
- **WHEN** any screen is open with the dark theme
- **THEN** the top bar shows a button named "Switch to light theme"
