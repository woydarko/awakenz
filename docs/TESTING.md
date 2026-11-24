# Testing

## Goals and scope
Before submission: the golden path (PRD journey 1) completes in under 5 minutes in the deployed World from a clean client, every F-01..F-11 acceptance criterion holds, and the jam's eligibility checks (SECURITY.md) pass.

## Test layers
- Unit: `src/logic/` (fight state machine, hazards math, clamps, assist, checkpoints) with Node's built-in test runner.
- Integration: local preview (`npm run start`) driven and observed by Claude via Decentraland's `unity-explorer-mcp` where it supports it (capability unverified), plus `npm run build` limit/type checks.
- End-to-end: full runs in the deployed RGL World from a clean client (logged-out or fresh browser profile), timed.
- Manual: owner playtests (feel, difficulty, readability), mobile preview (best effort), audio levels.

## Acceptance test matrix
| Feature/risk | Scenario | Expected result | Layer | Status |
| --- | --- | --- | --- | --- |
| F-01 | Spawn | Controls card + objective visible; facing titan | Manual | Not run |
| F-02 | Boss HP 4 -> 3 | HUD bar shows 3 segments same frame | Unit (state) + Manual | Not run |
| F-03 | Enter gate first time | Card 3 s; first attack >= 2 s after card closes | Unit | Not run |
| F-03 | Re-enter gate | No card replay | Unit | Not run |
| F-04 | Charge pylon 2.0 s in range | Pylon charged | Unit | Not run |
| F-04 | Release E at 1.5 s | Progress resets to 0 | Unit | Not run |
| F-04 | Leave 3 m range while holding | Progress resets | Unit | Not run |
| F-04 | 3 pylons charged | Shield down 6 s | Unit | Not run |
| F-04 | Click core with shield up | No HP change, "shielded" event | Unit | Not run |
| F-04 | Window expires | Shield up, pylons reset, HP unchanged | Unit | Not run |
| F-04 | Round 2 | Exactly one drain event | Unit | Not run |
| F-05 | Ring passes grounded player | -1 heart | Unit | Not run |
| F-05 | Ring passes airborne player | No damage | Unit | Not run |
| F-05 | Slam, player 3.5 m away | No damage | Unit | Not run |
| F-06 | Two hits within 1 s | Only 1 heart lost | Unit | Not run |
| F-06 | 0 hearts in phase 1 | Respawn arena start, 3 hearts, boss HP kept | Unit + Manual | Not run |
| F-07 | HP reaches 2 | Transform once, player on safe ring, no damage during transform | Unit + Manual | Not run |
| F-08 | Hold E while steam on | No progress | Unit | Not run |
| F-08 | Vent 1 broken then death | Respawn at shoulder | Unit | Not run |
| F-08 | Touch electrified floor | -1 heart, placed at checkpoint | Unit + Manual | Not run |
| F-08 | Avatar on moving/tilting platform | Rides along or design fallback applied | Manual (spike) | Not run |
| F-09 | HP 0, click head core | Collapse + VICTORY with time and deaths | Unit + Manual | Not run |
| F-09 | Play Again | Full reset to spawn state | Unit + Manual | Not run |
| F-10 | Scene limits | < 90k triangles, < 1,800 entities, no deploy-blocking errors | Build/CLI | Not run |
| F-10 | Each event has SFX | Sound plays | Manual | Not run |
| F-11 | 2 deaths in phase | Intervals x1.25 | Unit | Not run |
| F-11 | Leave arena mid-fight | No attacks until re-entry | Unit | Not run |
| Golden path | Fresh player, deployed World | Clear < 5:00 (target 3-4 min) | E2E manual | Not run |
| Mobile (best effort) | Mobile preview: hold E, jump, click core | Inputs work; HUD not under joystick | Manual | Not run |
| Security | Repo secret scan before public | No keys, no `.env`, no wallet addresses | Manual/grep | Not run |
| Rules | LICENSE + credits + World public | Present and reachable logged out | Manual | Not run |
| Rules | After deadline | No deploys to the World (git tag `submission` matches deployed build) | Process | Not run |

Permission and tenant-isolation tests: not applicable (no accounts, no server in core). Stretch F-12 would add: forged short time rejected; client cannot write Storage.

## Fixtures and environments
- Synthetic test data: `FrameInput` fixtures built in tests (player positions on/off ring, in/out of range).
- External services: none mocked; explorer behavior checked manually/spike.
- Reset/isolation: each test creates a fresh `FightState` via `initialState()`.

## Verified commands
- Unit: `npm test` (= `node --test tests/`, Node 26 type stripping; Passed 2026-11-24, 1 test)
- End-to-end: Not configured (manual runs in the World)
- Build/type check: `npm run build` (Passed 2026-11-24)

## Release criteria
All Must rows pass; golden path cleared under 5:00 by at least 2 fresh players (owner counts as fresh only for the first run); no deploy-blocking errors; rules rows pass. Any failing Must row is a blocker or gets cut with owner approval and noted in STATE.md. Owner: Darko.

## Results
For each execution record command, result, failures, and untested limitations. Keep Not run distinct from Passed. Include regression tests for important bug fixes.
- 2026-11-24 `npm test`: 1 passed, 0 failed (smoke). `npm run build`: passed. Note: `tests/` is excluded from tsconfig (no @types/node); tests are type-stripped by Node only.
