## MODIFIED Requirements

### Requirement: Settings screen
The system SHALL provide a Settings screen at `/settings` headed "Settings" with groups Rating, Repertoire building
(coverage depth, line depth, winning lines), Practice (daily goal, practice mode, pause after a move), Board and
appearance (theme, piece animation, sounds), Online accounts and a danger zone "Reset all learning", each setting a
row with its title, description and control; every control saves its change immediately without a Save button.

#### Scenario: Change daily goal
- **WHEN** the user presses + on the daily goal stepper showing 10
- **THEN** `dailyGoal` 11 is saved

#### Scenario: Stepper limits
- **WHEN** the daily goal is 1 or 500
- **THEN** the decrease or increase button respectively is disabled

#### Scenario: Groups
- **WHEN** the Settings screen opens
- **THEN** it shows the headings "Rating", "Repertoire building", "Practice", "Board and appearance", "Online
  accounts" and "Reset all learning", in that order

### Requirement: Coverage depth presets
The system SHALL offer coverage depth as a "Coverage depth" select with the options "Standard · 1 in 150 games",
"Advanced · 1 in 200 games", "Tournament ready · 1 in 300 games", "Bulletproof · 1 in 400 games", "Expert · 1 in 600
games" and "Encyclopedic · 1 in 1000 games"; choosing one saves `coverageThreshold` = 1/N. A stored threshold that
matches no preset is shown as a selected, disabled "Custom · 1 in N games" option.

#### Scenario: Pick a preset
- **WHEN** the user selects "Expert · 1 in 600 games"
- **THEN** `coverageThreshold` 1/600 is saved

#### Scenario: Custom threshold
- **WHEN** the stored threshold is 1/250
- **THEN** the select shows "Custom · 1 in 250 games" selected and that option cannot be chosen again

### Requirement: Line depth presets
The system SHALL offer the line depth as a "Line depth" select of "5 moves", "7 moves", "10 moves", "12 moves", "15
moves" and "No limit" (stored as 60); choosing one saves `lineDepth`. A stored depth that matches no preset is shown
as a selected, disabled "Custom · N moves" option.

#### Scenario: Pick a preset
- **WHEN** the user selects "7 moves"
- **THEN** `lineDepth` 7 is saved

#### Scenario: No limit
- **WHEN** the user selects "No limit"
- **THEN** `lineDepth` 60 is saved

#### Scenario: Custom depth
- **WHEN** the stored depth is 8
- **THEN** the select shows "Custom · 8 moves" selected and that option cannot be chosen again

### Requirement: Practice, board and account settings controls
The system SHALL let the user choose the practice mode (Individual moves, Complete lines every time, Complete lines
once per session), the pause after a move (Never, After mistakes, Always), the theme (Dark, Light), piece animation
(Off, Fast, Normal, Slow), sounds on/off and the Chess.com and Lichess usernames. The chosen theme is shown at once;
if saving it fails the previous theme is shown again with an error toast.

#### Scenario: Turn animation off
- **WHEN** the user picks "Off" for piece animation
- **THEN** `animation` `none` is saved and boards stop animating moves

#### Scenario: Switch to light
- **WHEN** the dark theme is shown and the user picks "Light"
- **THEN** the app turns light at once and `{"theme": "light"}` is saved

#### Scenario: Theme save fails
- **WHEN** the user picks "Light" and the settings patch fails
- **THEN** the dark theme is shown again, "Dark" is selected and an error toast shows the failure

### Requirement: Winning lines setting control
The Settings screen SHALL show under Repertoire building a row "End lines at a winning evaluation" described "Stop a
line once the engine gives you at least this advantage." with a segmented control labelled "Winning threshold"
offering +1.0, +1.5, +2.0, +2.5 and +3.0, the saved value selected; choosing one saves it at once, and a failed save
rolls back and shows the error like the other settings.

#### Scenario: Choose a threshold
- **WHEN** I choose +2.0 on the Settings screen
- **THEN** `PATCH /api/settings` is sent with `{"winningThreshold": 2}` and +2.0 stays selected after a reload

### Requirement: Onboarding step 1, rating
The system SHALL start onboarding with "What’s your rating?" (eyebrow "Getting started · Step 1 of 2") showing
the rating fields prefilled from settings; "Continue" saves rating, platform and time control and moves to step 2
once the save succeeds; if the save fails the user stays on step 1 with the chosen values and sees an error message;
"Skip setup" marks the user onboarded and goes home.

#### Scenario: Continue
- **WHEN** the user sets 1200 Chess.com rapid and clicks Continue
- **THEN** those three values are saved and the guided builder step is shown

#### Scenario: Continue fails
- **WHEN** the user clicks Continue and saving the rating fails
- **THEN** step 1 stays shown with the values the user chose and an error toast with the failure message appears

#### Scenario: Skip setup
- **WHEN** the user clicks "Skip setup"
- **THEN** `onboarded` true is saved and the user is taken to `/` (replacing history), even if the save fails
