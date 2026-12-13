## MODIFIED Requirements

### Requirement: Import screen
The web app SHALL provide an import screen at `/openings/:id/import` under the Openings header, reached from the overview's "Import a PGN or Lichess study" link and from the repertoire settings, with an explanation naming the side and repertoire, and three sources to choose from: "PGN file", "Lichess study" and "Your games"; the sources are disabled while an import runs.

#### Scenario: Default source
- **WHEN** the screen opens
- **THEN** the PGN source is selected

#### Scenario: Reached from the overview
- **WHEN** the user clicks "Import a PGN or Lichess study" on the overview of `r1`
- **THEN** `/openings/r1/import` opens
