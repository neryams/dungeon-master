# On-Demand Character Sheet Modal and Complete Sheet Views

## Context

Inspection of the Electron desktop UI (`desktop/index.html`, `desktop/theme.css`, `desktop/app.ts`), LAN UI (`desktop/lan.ts`), and saved campaign entities confirmed two UI gaps in how character information and inventory were surfaced:

1. **Sidebar visibility**: In `desktop/index.html` and `desktop/theme.css`, `#sheet` sat at the bottom of the narrow (216px, or 190px at compact widths) left sidebar beneath `#party`, `.seat-actions`, and the 220px-tall `#map-legend` ("Map key"), pushing inventory out of view during play. In addition, when no character seat was selected (`selected === undefined`, e.g., on load or in `Table` seat), `renderSheet()` rendered only `"Select a character to view their sheet."`, hiding all character stats and inventory.
2. **Omitted character and item fields**: `src/sheets.ts` and `src/player-view.ts` already projected full audience-filtered `sheet.character` entities (`description` containing class/level/features/cantrips/prepared spells per `skills/create-campaign/SKILL.md`, `proficiency`, `saves`, `skills`, `deathSaves`, `relationships`) and `sheet.inventory` items (`description`, `status`, `charges`), but `desktop/app.ts` and `desktop/lan.ts` omitted most of those fields and did not display ability modifiers.

Note: `project_journal` MCP tools were not loaded in this session, so this entry was written directly to `docs/journal/` per the fallback documented in `AGENTS.md`.

## Decisions and Rationale

- **On-demand modal dialog (`#sheet-dialog`) without backend/IPC changes**:
  - Kept `src/sheets.ts`, `src/player-view.ts`, and `src/desktop/contracts.ts` unchanged because `state.sheets` already delivers the full audience-filtered character, inventory, and placement data.
  - Added `<dialog id="sheet-dialog">` in `desktop/index.html` with a character switcher (`#sheet-dialog-select`), close control (`#sheet-dialog-close`), and scrollable `#sheet-dialog-body` displaying vitals (HP/temp HP, AC, proficiency, death saves), conditions, ability scores with modifiers, saving throws, skills, formatted resources/spell slots, safely rendered `description` (spells, features, and character details via `markdownMessage`), full inventory cards (quantity/depleted state, equipped badge, charges, item status, item description), placements, and relationships.
  - Added a `"Sheet"` footer strip button (`.party-sheet-button`) showing item counts on each party card in `#party` (preserving `.party-card` as the first `<button>` per member) and an `#open-sheet-modal` button in the sidebar `#sheet` pane.
  - Defaulted sidebar `#sheet` rendering to the first visible party sheet when no character seat is selected, and kept `#sheet-dialog` synchronized across live snapshot revisions (`renderState()`) while closing it on campaign transitions.
- **Shared formatting helpers (`desktop/dom.ts`) and LAN parity (`desktop/lan.ts`)**:
  - Extracted `signedModifier`, `abilityModifier`, `formatSheetKey`, and `orderedAbilityEntries` into `desktop/dom.ts` and reused them in both `desktop/app.ts` and `desktop/lan.ts`, enriching `#sheet-content` in the LAN client with character `description`, ability modifiers, and item descriptions/charges/status.

## Completed Changes

- `desktop/index.html`: Added `<dialog id="sheet-dialog">` with `#sheet-dialog-title`, `#sheet-dialog-select`, `#sheet-dialog-close`, and `#sheet-dialog-body`.
- `desktop/dom.ts`: Added `signedModifier`, `abilityModifier`, `formatSheetKey`, and `orderedAbilityEntries`.
- `desktop/theme.css` and `desktop/app.css`: Styled `.party-member`, `.party-sheet-button`, sidebar `#sheet` enhancements (`.sheet-sidebar-header`, `.ability-mod`, `.sheet-item-note`), and `#sheet-dialog` modal layout responsive down to `1000x720`.
- `desktop/app.ts`: Implemented `openCharacterSheet`, `renderCharacterSheetModal`, enhanced `renderParty` and `renderSheet`, and wired `#sheet-dialog` open/switch/close/refresh lifecycle.
- `desktop/lan.ts`: Added ability modifiers, `Spells, features & details`, and item `charges`/`status`/`description` to `#sheet-content`.
- `test/desktop-ui.mjs`: Enriched test fixture character/item metadata in memory and verified default sidebar inventory visibility, `#sheet-dialog` opening from both `.party-sheet-button` and `#open-sheet-modal`, `1000x720` viewport fit without horizontal overflow, rendered conditions/spells/abilities/saves/skills/resources/inventory details, and modal character switching.
- `docs/desktop.md`: Documented the character sheet modal triggers and contents.

## Verification

- `TMPDIR=/private/tmp npm run typecheck`: passed.
- `TMPDIR=/private/tmp npm test`: 269/269 tests passed.
- `TMPDIR=/private/tmp npm run test:desktop`: 7/7 Electron Playwright UI tests passed (and `sheet-dialog.png`, `table.png`, `compact.png` screenshots visually inspected).
- `TMPDIR=/private/tmp DM_CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:lan`: 1/1 browser LAN UI test passed.
- `TMPDIR=/private/tmp npm run test:journal`: 1/1 isolated journal integration test passed.
- `npm run format:check` and `git diff --check`: verified cleanly.

## Known Limitations and Next Steps

- Spells and class features continue to come from `entity.description` and `character.resources` (such as `spell_slots_1`) because `Character` in `src/schema.ts` has no dedicated structured spell list schema; no campaign schema migration was introduced.
- Restart the desktop app (`npm run desktop`) when running from source so Electron loads the rebuilt `build/desktop/` assets.
