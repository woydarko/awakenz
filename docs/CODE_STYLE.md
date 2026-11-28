# Code Style

## Languages and conventions
- Language/version: TypeScript as configured by the Decentraland SDK7 scene template (`npx @dcl/sdk-commands init`); Node v26.13.1 locally.
- Naming: files `camelCase.ts` (UI `ui.tsx`); types/interfaces `PascalCase`; functions/variables `camelCase`; constants `SCREAMING_SNAKE_CASE` in `src/logic/constants.ts`; entity names (for debugging) `PascalCase` e.g. `BossTorso`.
- Formatting/linting: whatever the scene template ships (to verify after scaffold). No extra linters added.
- Type safety: `npm run build` (stricter than `start`) must pass before every deploy. No `any` in `src/logic/`.

## Organization
- Directory responsibilities: match ARCHITECTURE.md project structure.
- Shared utilities: `src/logic/hazards.ts` for geometry/damage math.
- Business logic placement: all game rules in `src/logic/` (pure, no `@dcl` imports). `src/scene/` and `src/ui.tsx` only render state and apply events.
- Import/dependency boundaries: `src/logic` imports nothing from `src/scene`, `src/systems`, `src/ui.tsx` or `@dcl/*`. `src/scene` may import `src/logic` types.

## Coding rules
- Keep functions focused; follow established repository patterns.
- All tunable numbers (timings, radii, damage) live in `src/logic/constants.ts`, named, with units in the name (`SLAM_DELAY_MS`, `RING_SPEED_MPS`).
- Every HUD element handles its states (hidden, active, success, danger).
- Avoid silent failures: event handlers log with `console.error` and continue.
- No new abstraction unless two real callers need it (ponytail).

## Errors and logging
- Error shape: thrown `Error` with a short message; caught at the system boundary.
- Logging levels and redaction: `console.log` only behind a `DEBUG` constant set to false before deploy; never log wallet addresses.

## Dependencies
- New packages: owner approval required. Default: none beyond the template.
- Versioning/lockfile practice: commit `package-lock.json`; `--save-exact` for any SDK branch (stretch F-12).

## Review checklist
- Implementation matches the approved feature acceptance criteria.
- Types, format, and lint checks use confirmed repository commands.
- No credentials or unrelated files in the diff.
- Tests cover meaningful changed behavior.
- No magic numbers outside `constants.ts`.

## Verified commands
- Format: Not configured (prettier config in package.json, no script)
- Lint: Not configured
- Type check + bundle: `npm run build` (Passed 2026-11-24, SDK 7.33.0)
Never invent commands or claim checks passed without running them.
