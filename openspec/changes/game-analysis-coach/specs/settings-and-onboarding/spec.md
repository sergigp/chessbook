# Spec Delta

## ADDED Requirements

### Requirement: Analysis and coach settings
The system SHALL add the settings `autoSyncMinutes` (one of 0, 15, 30, 60, 180, 360; default 60) and `aiCoach`
(boolean, default true), accepted by the partial update endpoint, and show them in the settings screen as "Sync games
automatically" (Off, every 15 min, 30 min, 1 h, 3 h, 6 h) and "AI coach (uses your Claude subscription)" with the
coach status next to it.

#### Scenario: Invalid interval
- **WHEN** `PATCH /api/settings { autoSyncMinutes: 7 }` is sent
- **THEN** the response is `400`

#### Scenario: Coach turned off
- **WHEN** `aiCoach` is set to false
- **THEN** no new coach job runs and stored coach texts are still shown
