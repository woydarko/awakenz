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
| F-03 | Enter gate first time | Card 3 s; first attack >= 2 s after card closes | Unit | Passed (unit, 11-25) |
| F-03 | Re-enter gate | No card replay | Unit | Passed (unit, 11-25) |
| F-04 | Charge pylon 2.0 s in range | Pylon charged | Unit | Passed (unit, 11-25) |
| F-04 | Release E at 1.5 s | Progress resets to 0 | Unit | Passed (unit, 11-25) |
| F-04 | Leave 3 m range while holding | Progress resets | Unit | Passed (unit, 11-25) |
| F-04 | 3 pylons charged | Shield down 6 s | Unit | Passed (unit, 11-25) |
| F-04 | Click core with shield up | No HP change, "shielded" event | Unit | Passed (unit, 11-25) |
| F-04 | Window expires | Shield up, pylons reset, HP unchanged | Unit | Passed (unit, 11-25) |
| F-04 | Round 2 | Exactly one drain event | Unit | Passed (unit, 11-25) |
| F-05 | Ring passes grounded player | -1 heart | Unit | Passed (unit, 11-25) |
| F-05 | Ring passes airborne player | No damage | Unit | Passed (unit, 11-25) |
| F-05 | Slam, player 3.5 m away | No damage | Unit | Passed (unit, 11-25) |
| F-06 | Two hits within 1 s | Only 1 heart lost | Unit | Passed (unit, 11-25) |
| F-06 | 0 hearts in phase 1 | Respawn arena start, 3 hearts, boss HP kept | Unit + Manual | Unit passed 11-25; manual not run |
| F-07 | HP reaches 2 | Transform once, player on safe ring, no damage during transform | Unit + Manual | Unit passed 11-25; manual not run |
| F-08 | Hold E while steam on | No progress | Unit | Passed (unit, 11-25) |
| F-08 | Vent 1 broken then death | Respawn at shoulder | Unit | Passed (unit, 11-25) |
| F-08 | Touch electrified floor | -1 heart, placed at checkpoint | Unit + Manual | Unit passed 11-25; manual not run |
| F-08 | Avatar on moving/tilting platform | Rides along or design fallback applied | Manual (spike) | Passed (docs/spikes.md b1, b2) |
| F-09 | HP 0, click head core | Collapse + VICTORY with time and deaths | Unit + Manual | Unit passed 11-25; manual not run |
| F-09 | Play Again | Full reset to spawn state | Unit + Manual | Unit passed 11-25; manual not run |
| F-10 | Scene limits | < 90k triangles, < 1,800 entities, no deploy-blocking errors | Build/CLI | Not run |
| F-10 | Each event has SFX | Sound plays | Manual | Not run |
| F-11 | 2 deaths in phase | Intervals x1.25 | Unit | Passed (unit, 11-25) |
| F-11 | Leave arena mid-fight | No attacks until re-entry | Unit | Passed (unit, 11-25) |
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
- 2026-11-25 logic lane merged (solouza/awakenz-logic ae2bd61, Tasks 3-7) after coordinator review against plan Review Focus 1-5: no blocking bugs. `npm test`: 61 passed, 0 failed. `npm run build`: passed (type check clean). Not run: manual/in-world checks (Task 8+). Note: ASSIST_FACTOR 1.25 lengthens intervals x1.25 (rate -20%, design says -25%); kept as tuning, revisit in playtest.
- 2026-11-25 23:32 Task 8 in-world run (local preview, Explorer MCP, primitive boss, build 22204f0): spawn -> phase 1 (3 pylons x2 rounds, chest core) -> transform at HP 2 -> climb (real jumps on helix steps 1-2 and 17-18 + bridge; middle steps skipped by teleport) -> 2 vents -> head core -> VICTORY (5:41, 10 deaths; bot run, no dodging) -> Play Again resets to spawn with intro card. Passed: F-02 HUD HP, F-03 card on replay, F-04 shielded/shield-down/expiry, F-06 respawn keeps boss HP, F-07 transform, F-08 vents + respawn at foot, F-09 victory + Play Again. No scene errors in log. Findings: (1) no F-01 controls card; (2) HUD shows "PHASE 1" during transform and victory; (3) vent plate sits fully inside its steam zone, steam = 2 hearts per burst with no warning, and checkpoint stays at foot until vent 1, so one burst can send the player down the whole climb; standing at torso edge (z 25.8) charges the vent with no steam risk; (4) chest core only clickable from the front half, last pylon behind the boss leaves a tight 6 s window; (5) arena respawn (24,0.2,8) is inside pylon 0 range. Not checked: SFX audible, full 18-step climb by real walking, mobile.
- 2026-11-25 23:40 playtest fixes (findings 1-5), TDD: new tests/playtest.test.ts (6 tests) failed first (missing hud.ts), then pass. (1) controls card (Shift/Space/E/click) shown from load until the intro starts or 15 s, once per session; (2) HUD label via `phaseLabel` (PHASE 1 / TRANSFORMING / PHASE 2 / FINAL BLOW / COLLAPSING / DEFEATED); (3) SHOULDER_ZONE (torso top, bridge, plates) sets the shoulder checkpoint on arrival, SteamTelegraph event 0.7 s before each burst (vents flash white), one heart max per burst, vent charges only inside its steam zone (closes the z 25.8 edge); (4) SHIELD_DOWN_MS 6000 -> 9000 (PRD F-04 + spec updated), core still front-only; (5) arena checkpoint -> (19.5,0.2,9), 4.6 m from pylon 0. `npm test`: 67 passed, 0 failed. `npm run build`: passed. Not run: in-world re-check of these fixes.
- 2026-11-26 Task 11/12 scene integration: boss GLBs at uniform scale 13/11.7 (shoulder deck at y 13), turned 180 degrees, invisible box colliders unchanged (torso x 20.5..27.5, y 7..13, z 22..26), cores and vent panels placed on the model anchors; VENT_PLATE_POS x 22/26 -> 22.7/25.3 and STEAM_ZONES to match; bridge widened to meet the torso. Arena: gate model + 2 hidden pillar colliders, 11 rim segments (segment 6 under the gate skipped), 3 pylon models + hidden colliders, 1 skyline tower. Audio: 6 SFX via playSound (one source each), music loop from intro to victory. Triangles as placed: boss 7,492 + arena 6,220 = 13,712. `npm test`: 67 passed, 0 failed. `npm run build`: passed. Not run: in-world look (facing, dormant pitch sign, arm sweep, model/collider fit), audio by ear, Creator Hub limit panel.
- 2026-11-26 00:50 in-world rerun after fc13cfc + 37fb2e3 (models + audio), local preview, Explorer MCP: spawn -> VICTORY (4:52, 11 deaths; bot run, no dodging). Passed: controls card + "Enter the arena" at spawn; boss model faces spawn, seated pose leans forward (sign looks right); intro card + rumble on arena entry; music loops; charge/hit/rumble SFX fire (AudioSource state, not heard by ear); chest core collider matches model socket; 9 s shield window; HUD TRANSFORMING / FINAL BLOW / DEFEATED; real jumps on helix steps 1-3, 10-12, 17-18 + bridge onto torso, no model blocking the invisible colliders; vents break while standing on plate; death after vent 1 respawns at shoulder; head core clickable from torso front-left. Scene stats: 19,880 / 90,000 triangles, 127 / 1,800 entities, 0 textures, 34 colliders. New finding: shoulder checkpoint (21.3, 13.2, 24) lies inside ARM_ZONE, so a respawn can land in an arm sweep (lost 2 hearts right after respawn). Not checked: SFX by ear, steam telegraph flash visually, Play Again after model build, mobile.
- 2026-11-26 fix: CHECKPOINT_POS.shoulder (21.3,13.2,24) was inside ARM_ZONE, so a shoulder respawn could land in the sweep. Moved to (19.6,13.2,24) on the bridge, west of ARM_ZONE x 20.5. New test: shoulder checkpoint outside ARM_ZONE and both STEAM_ZONES, inside SHOULDER_ZONE, on the bridge; arm tests now use a torso-deck point. `npm test`: 68 passed, 0 failed. `npm run build`: passed. Not run: in-world respawn check.
- 2026-11-26 01:20 in-world check of db5fae5: reached phase 2, walked bridge onto torso, dropped onto the electrified floor -> respawned at shoulder checkpoint (19.6, 13.08, 24) on the bridge, grounded, no fall, no arm-sweep hit over 17 s (> one 8 s arm cycle). Passed. Note: hearts showed 2/3 after the respawn (1/3 before the drop), so one extra heart was lost around the respawn; cause not pinned down.
- 2026-11-26 fix for the extra heart after a floor respawn: likely cause is the teleport landing later than INVULN_MS (1 s) while the player still reads as on the floor, so a second floor hit fired. New `fallPending` state: one fall costs one heart; further floor frames only re-emit Respawn until the player is off the floor. Regression test added (fails before, passes after). `npm test`: 69 passed, 0 failed. `npm run build`: passed. Not run: in-world confirmation of the cause.
- 2026-11-26 Task 10 full HUD (src/ui.tsx, src/ui/tokens.ts, 1920x1080 virtual canvas): BossBar (4 segments, cyan/red, label "TITAN, <phase>"), objective copy via `objectiveText` (new test), timer mm:ss top-right, hearts 48 px with 300 ms flash on hit, charge ring 120 px (fill + %), name card, one banner at a time (SHIELD DOWN!, CLIMB!, STRIKE THE CORE), toasts, victory panel 720x420 with Play Again 320x72, controls card centred in pre-fight (no longer top-left), small hint bottom-right while fighting. Deviation: banners live in systems/fight.ts (`getBanner`), not `pushBanner` in ui.tsx, to avoid a circular import. `npm test`: 70 passed, 0 failed. `npm run build`: passed. Not run: step 3 visual check of every screen state on desktop and mobile.
- 2026-11-26 copy pass (redesign brief section 5): objectives, phase labels, banners, toasts, controls card, victory panel and button rewritten (no exclamation marks, no em dashes); boss name/title moved to `BOSS_NAME`/`BOSS_TITLE` in src/logic/hud.ts. Boss voice lines written into docs/hackathon/orca/spec-audio.md. `npm test`: 70 passed, 0 failed. `npm run build`: passed. Not run: on-screen check.
- 2026-11-26 audio lane merged (618a4f6, ElevenLabs): 12 SFX + 11 boss lines wired; one voice channel with HUD subtitles; triggers intro, first shield break, boss hit (alternating), transform, player death (rotating 3), shoulder, final, collapse. Test: every line has its file, <= 4.5 s, no ! or em dash. `npm test`: 71 passed, 0 failed. `npm run build`: passed. Not run: listening (nobody has listened to the 23 files yet), in-world check.
- 2026-11-26 boss renamed AUGUR, the Engine That Waits (owner): HUD name card, boss bar, victory title, README, PRD F-03, DESIGN_SYSTEM, design spec. Voice lines contain no name; no re-record. `npm test`: 71 passed, 0 failed. `npm run build`: passed.
- 2026-11-26 titan lane merged (b34684a, 11 GLBs, 11,944 tris + 484 collider tris) and integrated: src/scene/rig.ts generated from boss_rig.json; boss.ts places flat parts at BOSS_ORIGIN (24,0,25) turned 180 degrees, tweens seated -> kneel over TRANSFORM_MS, left-arm sweep raise/sweep/rest about the rig pivot/axis, GLB `_collider` meshes on the physics layer only (clicks reach the cores); cores and vent pads are primitives on their parts. Helix platforms and bridge removed. Constants moved to the rig anchors (foot safe circle at the fingertips, shoulder checkpoint on the right shoulder pad, vent plates/steam zones/arm zone on the back deck, shoulder zone), pylon ring 14 -> 15 m. New tests: layout consistency, constants vs rig. `npm test`: 73 passed, 0 failed. `npm run build`: passed. Not run: anything in the Explorer (facing, colliders walkable, climb time 45-75 s, head core clickable from the pad, arm sweep look). Cut rule: walkable end to end by 2026-11-28 06:00.
- 2026-11-26 boss animation pass (review A1-A4, src/scene/bossAnim.ts, scene-side only; logic and hit boxes unchanged): A1 slam = arm on the target side rises during SLAM_DELAY then the fist comes down toward the telegraph point in the last 250 ms; ring = both arms rise and both fists hit the floor in front as the ring fires; arms return 500 ms after each attack. A2 seated breathing (torso, head, cores, vent pads, 0.12 m over 3.2 s) and head yaw toward the player (clamped +-35 degrees, also while kneeling). A3 flinch on BossHit (6 degrees) and stagger on ShieldBroken (14 degrees). A4 collapse: every part topples forward/sideways with its own spin and lands near the floor. `npm test`: 73 passed, 0 failed. `npm run build`: passed. Not run: anything in the Explorer (rotation signs, whether the fist visibly reaches the slam circle, flinch direction). Model fixes M1-M5 sent to the titan worker (spec-titan-v2.md).
