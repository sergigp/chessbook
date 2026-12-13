## MODIFIED Requirements

### Requirement: Builder URL and position
The web builder SHALL live at `/openings/:id/build?line=<uci,uci,…>` under the Openings header, showing the position reached by the line; a missing, malformed or illegal line shows the start position. Navigating replaces the history entry, and Escape (outside text inputs) returns to the repertoire overview `/openings/:id`.

#### Scenario: Illegal line param
- **WHEN** the URL has `?line=e2e4,e2e4`
- **THEN** the builder shows the start position

#### Scenario: Escape
- **WHEN** the user presses Escape in the builder of `r1` outside a text field
- **THEN** `/openings/r1` opens

## REMOVED Requirements

### Requirement: Builder mode banner
**Reason**: Coloured mode banners are dropped; the Build tab of the Openings header already says where the user is.
**Migration**: The Practice tab next to Build practises the repertoire.
