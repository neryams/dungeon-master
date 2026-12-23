# v0.7.0 Windows x64 Release and Stacked PR Merge

## Context

Prepared the initial public GitHub Release (`v0.7.0`) for Dungeon Master with Windows x64 desktop artifacts (`win32-x64`). Pulling the latest repository state showed that stacked PRs #14 (`character-sheets`), #15 (`narration-panel-virtualization`), and #16 (`setup-pitch-and-motif-calibration`) had merged into their intermediate stacked base branches on 2026-12-19 rather than `main` (`1ec33bb`, PR #13).

Project journal MCP tools were unavailable in this session; per `AGENTS.md`, `docs/journal/` was searched/read directly and this dated Markdown entry was written as the authoritative fallback.

## Decisions and Rationale

1. **Merge stacked PRs #14–#16 onto `main` before cutting `v0.7.0`**:
   - Merging `origin/narration-panel-virtualization` (`c7a5860`, containing `02a24fb`, `066aa92`, and `d1483a6`) into `main` brought the on-demand character sheet modal, narration transcript virtualization, and spoiler-free setup pitch confirmation / motif calibration onto `main` prior to packaging.
2. **Account for Windows NTFS file-mode reporting in Gemini speech credential tests (`test/speech-credentials.test.mjs`, `test/speech-main-ui.mjs`)**:
   - On Windows NTFS, `stat().mode & 0o777` reports `0o666` (`438`) rather than POSIX `0o600` (`384`). Updated both tests to expect `process.platform === 'win32' ? 0o666 : 0o600`, matching the existing cross-platform convention in `test/performance.test.mjs`.
3. **Bump package, plugin, and MCP/desktop client version metadata to `0.7.0`**:
   - Updated `package.json`, `package-lock.json`, `plugin.json`, `src/server.ts`, `src/desktop/codex.ts`, and `src/desktop/models.ts` from `0.6.0` to `0.7.0`.

## Completed Changes

- Merged `origin/narration-panel-virtualization` (`c7a5860`, PRs #14–#16) into `main`.
- `package.json`, `package-lock.json`, `plugin.json`, `src/server.ts`, `src/desktop/codex.ts`, `src/desktop/models.ts`: Bumped version to `0.7.0`.
- `test/speech-credentials.test.mjs`, `test/speech-main-ui.mjs`: Fixed POSIX-only `0o600` `stat().mode` assertion on Windows (`win32`).

## Verification Run

- `npx prettier --check --end-of-line auto` on all modified files (passed)
- `npm run typecheck` (passed)
- `npm test` (269/269 tests passed)
- `npm run test:journal` (1/1 isolated journal daemon integration test passed)
- `npm run desktop:dist` (built `release/win-unpacked/`, `release/Dungeon Master-0.7.0-x64.exe`, and `release/Dungeon Master-0.7.0-x64.zip` with bundled Node.js `v22.23.3` x64)
- `npm run desktop:smoke -- --launch` (passed bundled Node/Sharp/CLI verification, isolated campaign creation, and packaged Electron UI launch + IPC check)

## Release Artifacts

- `release/Dungeon Master-0.7.0-x64.exe` (245.75 MiB, SHA-256 `b14810dd2c0b4ad4f0b51b8a52965ab47f5368aca49687b11431ab2bab132cb9`)
- `release/Dungeon Master-0.7.0-x64.zip` (329.80 MiB, SHA-256 `6ed5d035f316b870babc58a7e495cdb9c4a52abdb93c0754e04631e1118d08ac`)

## Known Limitations and Next Steps

- Windows x64 binaries are unsigned (`signAndEditExecutable: false`), so Windows SmartScreen may display an unknown-publisher prompt on first launch.
- Optional macOS `arm64` DMG/ZIP `0.7.0` installers can be attached to the `v0.7.0` release from a macOS build host via `npm run desktop:dist` and `gh release upload v0.7.0`.
