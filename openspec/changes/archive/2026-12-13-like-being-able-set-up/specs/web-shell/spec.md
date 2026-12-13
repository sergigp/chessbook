# Spec Delta

## MODIFIED Requirements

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
