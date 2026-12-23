# Narration Panel Offscreen Virtualization with Spacers

## Context

In `desktop/app.ts`, `renderTranscript()` rebuilt every turn and roll card into `#transcript` whenever `transcriptKey` changed and kept every DOM node mounted regardless of transcript length. Over long sessions, keeping all Markdown message articles and roll cards mounted increases DOM size and layout cost.

Note: `project_journal` MCP tools were not loaded in this session, so this entry was written directly to `docs/journal/` per the fallback documented in `AGENTS.md`.

## Decisions and Rationale

- **Windowed virtualization with cached nodes and measured heights (`desktop/app.ts`, `desktop/theme.css`)**:
  - Set `#transcript` to `display: flex; flex-direction: column; overflow-anchor: none;` with `#transcript > * { flex-shrink: 0; }` so child outer vertical margins never collapse against each other or against spacers, keeping `sum(outerHeight)` identical before and after eviction.
  - Cache built DOM nodes (`transcriptNodes`) and measured outer heights (`transcriptHeights`, measured once per unmeasured item via `measureOuterHeight()` in a single synchronous layout pass) keyed by immutable item identity/state (`turn:...`, `roll:...`).
  - Maintain a buffered viewport window (`overscan = Math.max(600, clientHeight * 1.5)` above and below the visible scroll range) on scroll and resize (`ResizeObserver`), replacing evicted offscreen prefixes and suffixes with `<div class="transcript-spacer" data-spacer="top|bottom" aria-hidden="true">` elements sized to the exact sum of omitted item heights.
  - Refresh `.message-read` button state via `renderNarration()` whenever newly visible items mount, anchor to the bottom when `nearBottom` or explicitly scrolling to bottom, and clear caches on campaign open/switch or `#transcript` width changes.

## Completed Changes

- `desktop/theme.css`: Configured `#transcript` as a non-collapsing flex column (`overflow-anchor: none`, `#transcript > * { flex-shrink: 0; }`) and styled `.transcript-spacer`.
- `desktop/app.ts`: Added `TranscriptItem`, node/height caches, `measureUnmeasuredTranscriptItems`, `updateTranscriptViewport`, `scrollTranscriptToBottom`, `scroll` listener, and `ResizeObserver` wiring; reset virtualization caches in `showCampaign()`.
- `test/desktop-ui.mjs`: Added an Electron Playwright check injecting a 30-turn transcript (`60` messages), verifying offscreen eviction at bottom (`< 60` mounted `.message` nodes with `[data-spacer="top"]` > 0), verifying re-mount and bottom eviction when scrolled to top (`[data-spacer="top"]` absent and `[data-spacer="bottom"]` > 0), and asserting `scrollHeight` parity within `2px` across top and bottom scroll positions.

## Verification

- `TMPDIR=/private/tmp npm run typecheck`: passed.
- `TMPDIR=/private/tmp npm test`: 269/269 tests passed.
- `TMPDIR=/private/tmp npm run test:desktop`: 7/7 Electron Playwright UI tests passed.
- `TMPDIR=/private/tmp npm run test:journal`: 1/1 isolated journal integration test passed.
- `npx prettier --check` on touched files and `git diff --check`: passed.

## Known Limitations and Next Steps

- This change virtualizes the desktop Electron transcript (`#transcript` in `desktop/app.ts`); the mobile/browser LAN transcript (`desktop/lan.ts`) remains unchanged.
- Restart the desktop app (`npm run desktop`) when running from source to load the rebuilt `build/desktop/` assets.
