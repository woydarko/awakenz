# Awakenz: design

Status: Approved by owner 2026-11-24. Date: 2026-11-24. Owner: Darko (solo).
Game title "Awakenz" and repo `awakenz`: approved by owner.

## Intent and why
Entry for **Game Over 2026: The Final Boss Fight** (Decentraland, itch.io, deadline 2026-11-30 23:59 UTC). Owner's goal: **1st place**. Owner's taste: a boss that changes mode when its health drops to half, and "unique mechanic" bosses in the style of classic 3D platformer bosses where you do not hit the boss directly but use the arena to make it vulnerable. Owner handed the concept design to Claude and picked it.

Why this concept wins on the jury's criteria: the 50% HP moment flips the whole fight, from a ground fight to climbing the boss's body. That one moment hits Boss Mechanics (tie-breaker 1), Creativity, Boss Design and World Design at once. Decentraland avatars have no built-in attack, so an "arena-puzzle" boss fits the platform's native inputs (run, jump, E, click) instead of fighting them.

## Goals
- A fresh player beats the boss in 3-4 minutes, always under 5 minutes, including onboarding and ending.
- The phase change at 50% HP is the memorable moment (the "demo moment").
- Controls understood within 10 seconds of spawning.
- Runs smoothly on desktop (primary). Mobile is best effort: checked once in a spike, not a release blocker.

## Non-goals
- Multiplayer or co-op (solo experience; other avatars may be present but do not affect the fight).
- Skinned/rigged boss animation. Boss moves as separate rigid parts.
- Story, dialogue, NPCs beyond the boss.
- Any on-chain feature, token, or wallet interaction in the game.

## Anti-goals (fails even if it technically works)
- A fight a normal player cannot finish within 5 minutes, or a boss that kills players on loops with no progress.
- Boss that is just a damage sponge clicked repeatedly.
- Depending on a live host, or anything that needs us to touch the World after the deadline.
- Copying another game's characters, names, art or levels.

## Constraints
- Rules: see `docs/hackathon/STATE.md` "Hackathon rules". Deploy freeze after deadline (auto-DQ). Public GitHub repo with open-source license.
- Platform: Decentraland SDK7, TypeScript, scene runs in sandbox (no DOM/WebGL), rendered by the Decentraland explorer.
- Submission World: RGL-assigned World (name pending). Deploy needs the owner's MetaMask signature each time.
- Scene limits for 3x3 parcels (n=9): 90,000 triangles, 1,800 entities, 2,700 bodies, ~66 materials, ~33 textures; textures power-of-two max 1024; glTF/GLB only. World storage budget unknown for RGL Worlds: keep total assets under 40 MB.
- Solo, 7 days, 3D from AI generation (ForgeGUI) or free assets; Blender + BlenderMCP available for decimation.

## Approaches (decided in conversation)
| Approach | Trade-off | Decision |
| --- | --- | --- |
| A. Code-first SDK7 CLI, all gameplay in TypeScript | Claude can build, test and verify everything from files and commands; git-friendly. Arena dressing by coordinates is slower. | **Picked** |
| B. Creator Hub visual editor + Smart Items | Fast visual layout; boss state machine awkward in Smart Items; hard for Claude to drive the GUI. | Rejected |
| C. Hybrid (editor for layout, code for gameplay, entities by name) | Owner does visuals, Claude does logic; two sources of truth, renames break code. | Rejected |
| three.js | Cannot render inside a Decentraland scene (sandbox, no WebGL) and would break the "deployed to a World" rule. | Rejected |

Creator Hub is still used for preview and as a publish fallback.

## The fight (golden path)
Times are targets for a first-time player with one death.

| Time | Beat | What happens |
| --- | --- | --- |
| 0:00 | Spawn | Player spawns on a platform outside the arena, facing the seated titan. HUD shows controls (Run Shift, Jump Space, Charge hold E, Strike click). |
| 0:20 | Intro | Entering the arena gate trigger plays the boss name card ("TITAN, the Sleeping Core") for 3 s, music starts, the titan's eyes light up. |
| 0:30 | Phase 1, round 1 | Three pylons around the arena. Player holds E for 2.0 s within 3 m of a pylon to charge it. Boss attacks: shockwave ring (jump over) and slam (step out of the red circle). All 3 pylons charged: beams hit the boss, shield breaks for 6 s, core on its chest glows. Player clicks the core: boss loses 1 of 4 HP segments, shield returns, pylons reset. If the 6 s window passes without a click, shield returns and pylons reset. |
| 1:20 | Phase 1, round 2 | Same loop, faster: charge 2.5 s, attacks more frequent, and the boss drains one charged pylon once (twist). Second core hit: HP 2/4. |
| 2:10 | Transform | Boss stands up (parts tween upward over ~6 s), flash + rumble sound, arena floor turns electrified (color swap). Player is auto-placed on the safe ring at the titan's foot. HUD: "CLIMB!". Player cannot be damaged during the transform. |
| 2:25 | Phase 2, climb | Route on the boss's body: foot, knee ledge, open palm, forearm ramp, shoulder, back. Two steam vents on the back. Standing on a vent's plate and holding E for 1.5 s breaks it (1 HP segment each). Vents blast steam on a cycle (2 s on, 3 s off); standing in steam costs a heart; charging only progresses while steam is off. The free arm sweeps across the shoulder path every 8 s with a 1.5 s rumble telegraph. Breaking vent 1 sets a checkpoint at the shoulder. |
| 3:40 | Final blow | Both vents broken: HP 0, boss staggers, head core cracks open. HUD: "STRIKE THE CORE". Player clicks the head core. Boss deals no damage in this state. |
| 3:45 | Victory | Boss parts collapse and sink, flash + explosion sound, VICTORY panel with clear time, deaths, and a Play Again button. |

### Player rules
- 3 hearts. A hit costs 1 heart and gives 1 s of invulnerability.
- 0 hearts: respawn at the current checkpoint with full hearts. Boss HP is never restored. Unfinished pylon charges and the current vent's progress reset.
- Checkpoints: arena start (phase 1), safe ring at the foot (phase 2 start), shoulder (after vent 1).
- Falling off the boss onto the electrified floor: 1 heart lost, placed back on the latest phase-2 checkpoint.
- Leaving the arena during the fight: fight pauses (boss idles); re-entering resumes.
- Assist: after 2 deaths in the same phase, boss attack rate and arm sweep speed drop 25%. A run timer is always visible; nothing ends the run at 5 minutes (assist exists so it is not needed).
- Play Again resets everything to the spawn state without reloading the scene.
- Other players in the World run their own independent fight (state is local per client).

### Damage and detection (implementation notes)
- Shockwave ring: pure distance check each frame. Hit when `abs(dist(player, bossCenter) - ringRadius) < 0.7 m` and player is grounded (`playerY < groundY + 0.4 m`). Ring speed starts at 6 m/s.
- Slam: telegraph circle at the player's position, 1.2 s later hit if the player is within 3 m.
- Steam and arm sweep: box zones toggled on a timer, checked against player position.
- Electrified floor: player below `groundY + 0.4 m` inside the arena and outside safe rings.
- All rules above live in a pure TypeScript game-logic module (no `@dcl` imports) so they are unit-testable with Node's built-in test runner.

## Art and audio
- Boss: modular parts generated with ForgeGUI 3D (torso, head with core, left arm, right arm, legs/base), decimated in Blender to fit the triangle budget (target under 40k triangles for the whole boss), exported GLB without Draco. Fallback: primitive-built boss with emissive materials if generation quality or credits fail.
- Arena: low-poly circular platform (radius ~18 m), three pylons, gate, spawn platform; from the OpenDCL asset catalog or primitives.
- Look: dark industrial metal, cyan core glow (phase 1), red/orange glow (phase 2). Readable from a distance.
- Audio: one boss music loop, hit, charge, shield-break, steam, victory SFX. Source: ForgeGUI music/SFX generation or licensed free assets; all credited.

## HUD
Boss HP bar with 4 segments and phase label (top center), hearts (bottom center), objective text (under boss bar), run timer (top right), pylon/vent charge ring (center, only while holding E), intro name card, transform banner, victory panel. Avoid top-left (explorer minimap/chat) and the mobile joystick area.

## Decided by the owner
- Concept: merge of "reactor" ground fight and "climb the giant" (owner asked for it, then handed design to Claude).
- Approach A, code-first SDK7.
- Solo; 3D via AI generation or free assets; Claude does nearly all the work through MCP/tools; owner signs deploys, plays, and submits.
- RGL World, MetaMask wallet, goal 1st place, repo named after the game.

## Claude's calls (owner can override)
- Title "Awakenz"; UI copy in English for an international jury.
- 4 HP segments; timing numbers above are starting values, tuned in playtests.
- 3x3 parcel World footprint.
- MIT license.
- Node built-in test runner for logic tests (no new test dependency).
- Mobile best effort (builder check): jury most likely on desktop; one mobile input check (hold E, jump, click) in the day-1 spikes.
- Credit priority (builder check): if ForgeGUI credits are short, spend them on the boss model first (Boss Design criterion); audio falls back to free licensed packs.
- Public docs (builder check): `docs/` ships in the public repo as build evidence; no wallet addresses, keys or personal data ever go there.
- Before the RGL World is assigned (builder check): build and verify in local preview; redeploys to the World before the deadline are allowed by the rules, so the first World deploy happens as soon as the name arrives.

## Risks to settle in the first build day (spikes)
1. Avatar standing on a parented, slowly moving/tilting platform: does it ride along or slide off? Fallback: phase-2 platforms static, only hazards move.
2. Reliable player position + grounded check (`Transform.get(engine.PlayerEntity)`).
3. Respawn teleport API (`movePlayerTo`, unverified name).
4. RGL World deploy pipeline works end to end with the owner's wallet.
5. ForgeGUI output quality and triangle counts after decimation.
6. Tween/Animator/AudioSource exact APIs (marked unverified in the skill notes).
7. Mobile app: hold E, jump, click work (best effort, not blocking).

## Left to the builder
Exact coordinates, colors, model choice per part, attack timings within the ranges above, file layout inside `src/`, HUD pixel layout.

## Stretch (cut automatically if behind)
- Leaderboard of best clear times (authoritative server + Storage).
- Mobile-specific HUD polish.
- Gameplay trailer for the itch page.
- Hard mode toggle after first clear.
