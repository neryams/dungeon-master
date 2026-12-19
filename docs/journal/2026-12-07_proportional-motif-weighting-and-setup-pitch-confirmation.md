# Proportional motif weighting and setup pitch confirmation

## Context

In live Electron tabletop play with Antigravity, small details supplied during campaign creation were becoming disproportionately weighted across both worldbuilding and ongoing prose:

1. **Setup-time scarcity and persistence lock-in**: Because a newly initialized campaign contains little more than `name` and `edition` in `campaign.json`, concrete nouns in titles (e.g., `"Iron Hill"`) or hedged allowances (e.g., `"some magic is acceptable"`) dominated batch creation of settlements, locations, NPCs, items, quests, and map illustrations. Once saved, `resume_campaign` (`src/service.ts`) and recent `state.table` turns (`src/desktop/host.ts`) echoed those motifs back into every subsequent turn.
2. **Qualifier blindness on upper-bound permissions**: Hedged tolerances (`"some X is acceptable"`, `"low magic"`) were treated as central themes rather than background ceilings.
3. **Duplicated sensory-stuffing guidance**: `DesktopHost` injected both `skills/run-campaign/SKILL.md` and `src/desktop/narration-guidance.ts` (`"Tell a vivid, concise story..."`) in every prompt, duplicating storytelling instructions despite `AGENTS.md` and encouraging repetitive sensory adjective stuffing.

`project_journal` MCP tools are unavailable in this session, so `docs/journal/` was searched directly and this dated Markdown entry was written directly as the documented fallback per `AGENTS.md`.

## Decisions and rationale

- **Calibrate input roles positively rather than adding negative prohibitions**:
  - **Proper names and titles** anchor geography, history, or a local landmark inside an otherwise varied, lived-in setting unless the player explicitly asks for that motif to dominate.
  - **Allowances, tolerances, and ceilings** set upper bounds on a grounded, mundane baseline, keeping the allowed element rare or incidental rather than centering settlements, quests, NPCs, map art, or loot around it.
  - **Core premises** drive the central conflict and immediate hooks.
- **Add a spoiler-free setup pitch checkpoint with an explicit-approval escape hatch**:
  - Before batch-creating entities, quests, maps, and artwork, the DM bounces a short, player-safe campaign pitch (1–2 short paragraphs covering the everyday feel of the starting place, practical tone/magic baseline, party fit, and inciting hook without spoiling hidden culprits or backstage motives) so the user can tweak or confirm miscalibrated motifs before events are committed.
  - When a user explicitly approves creating the complete playable opening immediately without checking back (including automated live delegation smokes such as `test/integration/setup.mjs`), the DM proceeds directly to building and verifying the opening.
- **Anchor ongoing narration locally and eliminate host prompt duplication**:
  - Replace `"vivid"` sensory pressure in `skills/run-campaign/SKILL.md` with clear, natural prose anchored in the immediate room, weather, conversation, and action at hand, keeping background allowances proportional across scenes.
  - Remove `src/desktop/narration-guidance.ts` so `DesktopHost` relies on the already-inlined `skills/run-campaign/SKILL.md` single source of truth.

## Completed changes

- Updated `skills/create-campaign/SKILL.md` with proportional weighting of proper names vs. tolerances/ceilings vs. core premises, the spoiler-free campaign pitch checkpoint (with immediate-approval escape hatch), and varied everyday functions/textures across starting locations and NPCs.
- Updated `skills/create-map-art/SKILL.md` to ground map background prompts in the specific location's ordinary materials and surroundings rather than exaggerating campaign titles or rare fantasy elements.
- Updated `skills/run-campaign/SKILL.md` to anchor narration in immediate local details and keep background allowances proportional rather than repeating macro title motifs across passages.
- Updated `src/desktop/host.ts` (`beginSetupOnce` and `setupGuidance`) for the pitch-and-confirm setup contract and removed the duplicate `NARRATION_GUIDANCE` interpolation; deleted `src/desktop/narration-guidance.ts`.
- Updated `docs/architecture.md`, `docs/desktop.md`, and `test/hotseat-setup.test.mjs` (covering proportional setup rules, pitch confirmation, immediate-approval escape hatch, local narration grounding, and single-source storytelling prompt inclusion).

## Verification

- `npm run typecheck` passed.
- `TMPDIR=/private/tmp npm test` passed (269/269).
- `TMPDIR=/private/tmp npm run test:journal` passed (1/1) using isolated temporary IPC/log directories without stopping or reconfiguring any existing user journal daemon.

## Known limitations and next steps

- Prompt calibration and pre-commit pitch confirmation apply to new campaign setups and ongoing narration; an already-created campaign whose saved entity descriptions and `scene.summary` are saturated with a motif would still surface those saved descriptions via `resume_campaign` until edited with `maintain-campaign` or `apply_campaign_changes`.
- Because LLM salience bias is probabilistic rather than deterministic, subtle models or very short prompts may still occasionally lean on a catchy noun during the initial pitch—which is why the pre-persistence pitch check gives the user a cheap correction point before entities and map art are written.
- Run a live Electron setup session with Antigravity using a stress-test title and hedged magic allowance (e.g., `"Iron Hill"` + `"some magic is acceptable"`) to evaluate the pitch turn and resulting location variety in practice.
