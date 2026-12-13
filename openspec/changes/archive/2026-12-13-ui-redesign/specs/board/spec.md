## MODIFIED Requirements

### Requirement: Board screen layout
The system SHALL lay out board screens with the board column (optional evaluation bar on its left, content under the
board) beside a scrollable side panel with a back control, title, subtitle, actions and a sticky footer, with no
coloured mode banner; below 900 px wide the columns stack.

#### Scenario: Practice banner
- **WHEN** a practice screen is shown
- **THEN** its side panel has no "Practicing" banner

#### Scenario: Narrow window
- **WHEN** the window is narrower than 900 px
- **THEN** the side panel is shown under the board
