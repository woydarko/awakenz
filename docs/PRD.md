# Product Requirements Document

## Project context
- Product: Awakenz, a Decentraland boss-fight game for the Game Over 2026 jam.
- Owner: Darko (solo, decision maker)
- Status: Approved (2026-11-24)
- Problem: The jam asks for an epic final boss fight in Decentraland that a player can beat in 5 minutes. Most entries will be "click the boss until it dies". Decentraland avatars have no attack of their own, so a fight must be built from the platform's native inputs (move, run, jump, E/F, click).
- Target users: (1) jury members rating 7 criteria on itch.io, often playing many entries in a row; (2) Decentraland players visiting the World.
- Desired outcome: a fresh player understands the controls in 10 s, beats the boss in 3-4 min, and remembers the moment the boss stands up and the arena turns into a climb. Goal: 1st place.
- Demo moment: at 50% HP the seated titan stands up, the floor turns electrified, and the player has to climb the boss's body.

## MVP scope
- Must ship: F-01 to F-11 below. One golden path: spawn, intro, phase 1 (2 rounds), transform, phase 2 climb, final blow, victory.
- Explicitly excluded: multiplayer/co-op, rigged character animation, story/dialogue/NPCs, on-chain features, wearables or rewards, more than 2 phases, difficulty select at start, localisation beyond English.
- Constraints: deadline 2026-11-30 23:59 UTC (internal target 22:00 +0700); deploy freeze after deadline; Decentraland SDK7 in a 3x3-parcel RGL World; scene limits (90k triangles, 1,800 entities); solo developer; assets from AI generation or free sources; public GitHub repo with MIT license. Desktop is the primary platform; mobile is best effort.

## Judging criteria -> feature
| Criterion | Features |
| --- | --- |
| Boss Design | F-03, F-07, F-10 |
| Boss Mechanics (tie-break 1) | F-04, F-05, F-07, F-08 |
| Gameplay & Controls (tie-break 2) | F-01, F-02, F-06, F-11 |
| Challenge & Victory | F-06, F-09, F-11 |
| Creativity & Originality | F-07, F-08 |
| World Design & Presentation | F-10, F-07 (electrified arena) |
| Technical Quality | all; verified by TESTING.md matrix and Phase 5 clean-client runs |

## User journeys
1. **Golden path (first-time player).** Actor: player who has never seen the game. Trigger: teleports into the World. Steps: reads controls on the HUD, walks through the gate, watches the 3 s intro, charges 3 pylons while dodging shockwaves and slams, strikes the exposed core, repeats once, survives the transform, climbs the titan, breaks 2 steam vents while dodging steam and the arm sweep, strikes the head core. Result: VICTORY panel with clear time and deaths, in 3-4 min. Failure/recovery: losing all hearts respawns at the phase checkpoint with boss HP kept; after 2 deaths in a phase the assist slows the boss.
2. **Fall during climb.** Actor: player on the titan's arm. Trigger: misses a jump. Steps: lands on electrified floor. Result: loses 1 heart, placed on the latest phase-2 checkpoint, climbs again; vents already broken stay broken.
3. **Replay.** Actor: player after victory (or a juror re-checking). Trigger: clicks Play Again. Result: full reset to spawn state without reloading.
4. **Leaving mid-fight.** Actor: player who walks out of the arena. Result: boss idles, HUD shows "Return to the arena"; re-entry resumes.

## Feature specifications
| ID | User need | Behavior | Acceptance criteria | Priority |
| --- | --- | --- | --- | --- |
| F-01 | As a new player, I need to know what to do immediately | Spawn platform outside the arena facing the titan; HUD controls card: Run Shift, Jump Space, Charge hold E, Strike click; objective "Enter the arena" | Given a player spawns, when the scene loads, then the controls card and objective are visible and the spawn faces the titan. Given the player enters the arena, then the controls card collapses to a small hint | Must |
| F-02 | As a player, I need to see the fight state | HUD: boss HP bar (4 segments) + phase label top center, objective text, hearts bottom center, run timer top right, charge ring center while holding E | Given any fight state, when it changes, then the HUD reflects it within one frame. Given the player is outside the scene, then no HUD shows (platform behavior) | Must |
| F-03 | As a player, I need the boss to feel like a boss | Entering the gate trigger plays a 3 s name card "AUGUR, the Engine That Waits", music starts, eyes light up; boss does not attack during the card | Given the fight has not started, when the player enters the gate, then the card shows for 3 s and the first attack starts no earlier than 2 s after it closes. Given the player re-enters later, then the card does not replay | Must |
| F-04 | As a player, I need a way to hurt an invulnerable boss | 3 pylons; hold E within 3 m for 2.0 s (round 1) / 2.5 s (round 2) to charge; releasing E or leaving range resets that pylon's progress; all 3 charged: shield down 9 s, core glows; click core = -1 HP segment; window expires: shield up, pylons reset. Round 2: boss drains one charged pylon once | Given 2 pylons charged, when the third finishes, then the shield breaks and the core is clickable for 9 s. Given the shield is down, when the core is clicked, then boss HP drops by 1 and pylons reset. Given the shield is up, when the core is clicked, then nothing happens except a "shielded" feedback. Given round 2, then exactly one drain happens | Must |
| F-05 | As a player, I need attacks I can read and dodge | Shockwave ring (expanding from boss, 0.6 m tall, jump over) and slam (red circle at player position, hits after 1.2 s, radius 3 m). Each attack has a visible and audible telegraph of at least 1.0 s. Round 2 increases frequency | Given a ring reaches the player, when the player is grounded, then 1 heart is lost; when airborne, then no damage. Given a slam telegraph, when the player is outside 3 m at impact, then no damage | Must |
| F-06 | As a player, I need failure to be fair | 3 hearts; hit = -1 heart + 1 s invulnerability; 0 hearts = respawn at checkpoint with full hearts; boss HP never restored; in-progress charges reset. Checkpoints: arena start, foot safe ring, shoulder | Given 0 hearts in phase 1, then the player respawns at the arena start with 3 hearts and boss HP unchanged. Given 2 hits within 1 s, then only 1 heart is lost | Must |
| F-07 | As a player, I need the half-HP moment to change the fight | At HP 2/4: ~6 s transform (boss parts tween up to standing), flash + rumble, floor turns electrified, player placed on the foot safe ring, HUD "CLIMB!", phase label "PHASE 2"; no damage during the transform | Given boss HP becomes 2, then the transform plays once, the player ends on the safe ring, and electrified-floor damage is active only after the transform ends | Must |
| F-08 | As a player, I need a climb that is a fight, not a walk | Route: foot, knee ledge, palm, forearm ramp, shoulder, back. 2 vents; stand on plate + hold E 1.5 s while steam is off = vent broken (-1 HP). Steam cycle 2 s on / 3 s off, vents flash 0.7 s before each burst, steam hit = -1 heart (max 1 per burst); the plate is the steam zone, so charging means standing in it. Arm sweep across the shoulder path every 8 s, 1.5 s rumble telegraph. Reaching the torso top = shoulder checkpoint. Falling on the floor = -1 heart, back to latest phase-2 checkpoint | Given steam is on, when holding E on a plate, then progress does not advance. Given the player reached the torso top, when the player dies, then respawn is at the shoulder. Given the player touches the floor, then 1 heart is lost and the player is placed at the checkpoint | Must |
| F-09 | As a player, I need a satisfying ending | HP 0: boss staggers, head core opens, HUD "STRIKE THE CORE", boss harmless. Click = collapse sequence (parts sink, flash, explosion SFX), VICTORY panel: clear time (mm:ss), deaths, Play Again | Given HP 0, when the head core is clicked, then the collapse plays and the VICTORY panel shows time and deaths. Given Play Again, then all state resets to spawn | Must |
| F-10 | As a juror, I need it to look and sound like an epic fight | Modular boss (torso, head+core, 2 arms, legs/base) built in Blender (BlenderMCP) or primitives fallback; arena radius ~18 m; cyan glow phase 1, red/orange phase 2; music loop + SFX for hit, charge, shield break, steam, victory | Given the scene, then total triangles stay under 90k and the scene loads without deploy-blocking limit errors. Given each event in F-04..F-09, then a sound plays | Must |
| F-11 | As a struggling player, I still need to finish in 5 min | After 2 deaths in the same phase, attack rate and arm sweep speed -25% for the rest of that phase. Leaving the arena pauses the fight | Given 2 deaths in phase 1, then attack intervals are 1.25x longer. Given the player leaves the arena, then no attacks fire until re-entry | Must |
| F-12 | As a competitive player, I want my best time ranked | Leaderboard of best clear times via authoritative server + Storage | Given a clear, then the best time is stored and top 10 shown | Stretch |
| F-13 | As a mobile player, I need a usable HUD | Mobile layout tuning (virtual 1600x720), larger touch targets | Given mobile preview, then no HUD overlaps the joystick | Stretch |
| F-14 | As a juror browsing itch, I want to see it before playing | 30-60 s gameplay trailer | Trailer on itch page | Stretch |
| F-15 | As a returning player, I want more challenge | Hard mode after first clear: no assist, faster attacks | Toggle appears only after a clear | Stretch |

### Changes approved by the owner on 2026-11-28 (supersede the rows above where they differ)
- F-04: pylons relocate to the next of 3 layouts every time the shield comes back (AUGUR smashes the old ones); a key prompt and a floor ring show the E range; charged pylons glow amber with crawling arcs. The chest core takes 6 Spark bolts per shield window (click fires the drone), marked by an amber triangle. Aim assist counts a shot that faces the open core when the camera cannot pitch up to it.
- F-05: three attacks cycle: shockwave (low wave to jump, then a 3 m energy wall with one gap marked by a cyan wedge), slam (scrap block drops on the red circle) and debris rain (5 circles around the player). Every hit has a visible attacker and a red warning; slam and rain also warn in text. Leaving the arena cancels attacks in flight.
- F-07: no teleport at the transform: a cyan beacon marks the planted hand and the floor goes live 6 s after the titan rises (12 s in all, with a countdown).
- F-08: arm sweep is a red-hot blade crossing the back deck that hits only where it is; steam and jet warnings are full-height red columns; the slap circle shrinks to the hit.
- F-09: last stand: the head core opens 2.4 s / seals 1.6 s and takes 6 bolts; the free hand smashes the player's spot every 3.2 s (closing circle, scrap block); the sweep continues 30% faster.
- F-09 (2026-11-29, overload finale): after the 6th head bolt the core floats free and 8 platforms rise in a ring around it; the core lances the player's platform (1.5 s telegraph, platform down 4 s, at most 3 down); 3 relays charged by standing 1.2 s beam the core; the third re-fires all three beams and the core detonates, then the collapse and VICTORY. The clear time stops at the third relay. Spec: docs/superpowers/specs/2026-11-29-overload-finale-design.md.
- F-10: arena radius 30 m in a 7x7-parcel engine yard; storm-foundry sky; card HUD (Cinzel boss name, Barlow body); 150 BPM code-made music; Spark drone with tracer, muzzle and impact effects. Measured 2026-11-28: 361 entities, 109,864 triangles (cap 490,000 for 49 parcels), 2 textures.

## Success measures
- Clear time: 3 playtesters (owner + 2 others if possible) who never played finish in under 5:00; median 3:00-4:00. Measured from the HUD timer.
- First-10-seconds: playtester can say what to do (charge pylons) without help.
- Performance: no visible stutter on the owner's PC in preview; Creator Hub/CLI shows no limit errors; triangles < 90k, entities < 1,800.
- Accessibility: every attack has both a visual and an audio telegraph; HUD text at least 24 px at 1920x1080 virtual; damage feedback not color-only (hearts count changes).

## Open decisions
- Game title and repo name - owner: Darko, needed before: repo creation (Phase 3).
- RGL World name - owner: Darko (form), needed before: walking-skeleton deploy (11-26 22:00).
- Whether moving platforms carry the avatar (spike) - owner: Claude, needed before: phase-2 build.

## Definition of ready
Scope, journeys, and acceptance criteria are approved by the owner. Unresolved blocking questions are listed above.
- F-09 (2026-11-30, owner): no head-core shooting. The second vent starts the overload (back-deck blast, core floats free); ring 14 m x 12 platforms plus a dock; chest core blows and smokes at the transform, head core dies dark and falls with the body; relay charge sparks and beam burst with new synthesized sfx (explosion, charge_up, beam_fire). Spec: docs/superpowers/specs/2026-11-30-core-damage-and-climax-design.md.
