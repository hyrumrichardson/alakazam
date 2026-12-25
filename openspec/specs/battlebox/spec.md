# battlebox Specification

## Purpose

Owns named groups of decks: which decks are in one, how they are organized by color and archetype, and the printed labels that go on their deck boxes.

## Requirements

### Requirement: Battleboxes group library decks

The system SHALL let users create, rename and delete battleboxes and choose which library decks each holds. A deck MAY be in several. Battleboxes SHALL be kept in browser storage. Deleting a battlebox SHALL ask first and keep its decks; a deck deleted from the library SHALL no longer appear in any battlebox.

#### Scenario: Create and fill a battlebox

- **WHEN** a user names a new battlebox and ticks decks in the picker
- **THEN** the battlebox holds those decks, also after a reload

#### Scenario: Delete a battlebox

- **WHEN** a user confirms deleting a battlebox
- **THEN** it is gone and its decks are still in the library

### Requirement: Decks are organized by color or archetype

A battlebox SHALL group its decks by their Legend's color combination or by archetype, as the user chooses, and SHALL remember that choice. It SHALL show how many decks play each color, including colors no deck plays. Archetypes SHALL group regardless of capitals.

#### Scenario: Switch the grouping

- **WHEN** a user chooses to group by archetype
- **THEN** decks sharing an archetype stand together, and decks without one come last

### Requirement: Decks carry label details

Each deck SHALL be able to carry an archetype and a second one, a decklist link, ratings from 1 to 5 for complex, proactive and interactive, up to four key cards and up to three strategy tips. All are optional. They SHALL be the same in every battlebox the deck is in, and SHALL NOT be part of share links.

#### Scenario: One deck, two battleboxes

- **WHEN** a user sets a deck's archetype in one battlebox
- **THEN** another battlebox with that deck shows the same archetype

### Requirement: Labels print at real size

The system SHALL lay a battlebox's labels out on US Letter pages with cut lines, each label cell 5 cm wide and 12 cm tall, in the battlebox's grouped order. A label SHALL show the deck's name, colors and archetype, its ratings when set, and a QR code of its link when it has one. The user SHALL be able to add a second cell per deck with key cards and strategy tips. Printing SHALL output the label pages only.

#### Scenario: Ten decks

- **WHEN** a user prints ten decks without key cards and tips
- **THEN** two pages come out, eight labels on the first and two on the second

#### Scenario: Ten decks with key cards and tips

- **WHEN** the same decks are printed with key cards and tips
- **THEN** three pages come out, with four decks on a full page

#### Scenario: Deck without a link

- **WHEN** a deck has no link
- **THEN** its label has no QR code, and the battlebox page points out the missing link
