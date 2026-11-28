# Assets

Models and the music loop are original work made for Awakenz (no AI 3D generation, no ForgeGUI, no third-party packs), MIT with the repo. Sound effects and the boss voice are AI-generated with ElevenLabs (Starter plan, commercial license; details in the Audio section); the boss voice is an original designed voice, not a clone.

## Models (`assets/models/`)

Made in Blender 5.1.2 through BlenderMCP by bpy scripts in `assets/source/`. Flat PBR materials, **no textures**. GLB (glTF 2.0 binary), no Draco, +Y up, metres.

### Boss: giant kneeling titan (11 parts)

Built by `assets/source/titan_parts.py` from the pose, route and anchors in `assets/source/titan_rig.py` (pure Python; `python assets/source/titan_rig.py` regenerates `assets/models/boss_rig.json` and prints the route table). Every part is **authored in the kneeling pose**: its GLB origin is its joint, so kneel pos = joint and kneel rot = 0. Triangles: visible meshes after triangulation, counted in Blender at export; collider triangles in brackets.

| Path | Part | Meshes | Triangles | Size |
|---|---|---|---|---|
| `boss_pelvis.glb` | hips, belt + pouches, hip axles, hip-to-spine rams, rear exhausts | `boss_pelvis` | 2,256 | 128 KB |
| `boss_torso.glb` | hunched chest, back carapace, **back deck** with 1 m railing (red top), both pauldrons, **pad-to-deck ramp** (27 degrees, chevrons), shoulder-blade shelves, waist rams, back hoses, collar exhausts | `boss_torso`, `core_chest_housing`, `core_chest`, `vent_l`, `vent_r`, `torso_collider` | 5,188 (+108) | 293 KB |
| `boss_head.glb` | helm, visor, layered crest, horns, jaw hinges + rams, neck hoses, crown core | `boss_head`, `core_head` | 2,544 | 142 KB |
| `boss_upperarm_r.glb` | right upper arm: second ramp (5 armour plates, 2 of them a 1.3 m narrow ridge) from the elbow cap to the pad, flush steam-jet grille, shoulder piston, hoses | `boss_upperarm_r`, `upperarm_r_collider` | 2,536 (+60) | 148 KB |
| `boss_forearm_r.glb` | right forearm ramp (8 armour plates in 3 runs split by 2 jump gaps), 2 steam-jet grilles, planted hand + 4 fingers, wrist cuff, elbow hinge + octagon cap with railing, twin pistons, hoses | `boss_forearm_r`, `forearm_r_collider` | 5,676 (+196) | 325 KB |
| `boss_upperarm_l.glb` | left upper arm (sweeps), octagon shell, hose | `boss_upperarm_l` | 636 | 36 KB |
| `boss_forearm_l.glb` | left forearm + fist (sweeps), elbow hinge, piston, knuckles, thumb | `boss_forearm_l` | 1,552 | 87 KB |
| `boss_thigh_r.glb` / `boss_thigh_l.glb` | thighs: octagon shells, layered front lames, pistons, hoses | one mesh each | 536 / 536 | 32 / 32 KB |
| `boss_shin_r.glb` / `boss_shin_l.glb` | shins, knee and ankle hinges, knee guards, feet | one mesh each | 1,720 / 1,808 | 95 / 100 KB |

**Boss total: 24,988 triangles** (budget 40,000) + 364 collider triangles, 1.39 MB. Shapes: chamfered-octagon lofted limbs, cylinder hinges at elbows, knees, ankles, hips and jaw, hydraulic rams, sagging hoses, layered (overlapping) lames and skirts, bevelled edges. The old `boss_legs`, `boss_arm_l`, `boss_arm_r` GLBs and the old part scripts are deleted; `boss_torso` and `boss_head` keep their names with new content. `src/scene/boss.ts` still loads the old files until the scene is moved to the new rig.

Materials (stable names): `boss_metal` `#2B3440`, `boss_metal_dark` `#1A2129`, `boss_trim` `#4A5664`, `boss_trim_worn` `#6B7785` (edge wear strips), `vent_grille` `#11161C`, `core_emissive` (chest core only), `core_head_emissive` (head core only), `eye_emissive` (visor), `seam_emissive` (cyan `#22D3EE`: riser seam on every climb step, chest seams, deck edge, elbow cap), `warning_emissive` (red `#FF5A36`: pad lips, vent tops, vent stand-spot marks), `collider` (only on `_collider` meshes). Emission strength 2.5-4 (`KHR_materials_emissive_strength`).

Colliders: `forearm_r_collider` (fingers ramp, hand ramp, 8 forearm ramp plates, octagonal elbow cap, 4-sided cap railing 1.1 m high), `upperarm_r_collider` (5 ramp plates), `torso_collider` (shoulder pad, pad-to-deck ramp, back deck, **solid torso block** under the deck x -4.8..4.8, y 9..16.6, z -5.9..-0.4, and a **shoulder shelf** x -5.6..-4.6, y 9..15.6, z -5.5..-0.4 that closes the gap between the upper arm and the body, and a **deck railing** 1.0 m high, 0.25 m thick: just outside the back edge (z -5.75..-5.5, full width; visible between the vents, inside the vent boxes behind them), both sides (x ±4.6..±4.85) and the front edge from x -3.0 to 4.85; only the pad-ramp entry x -4.6..-3.0 stays open). Vent stand spots and steam zones (z -5.5..-3.5) stay clear. Ramp colliders are tilted boxes that abut end to end; the visible plates are the same boxes bevelled and 0.1 m shorter. Nothing inside the body is reachable: the deck sits on the torso block and the shelf top is flush with the pad. Set `invisibleMeshesCollisionMask` to physics. The rest of the body has no collider.

### Rig (`assets/models/boss_rig.json`)

Boss-local DCL axes (x right, y up, z forward; boss faces +Z; boss right = -X), metres, degrees, origin on the floor under the pelvis. Parts are flat: set each entity to `parts.<p>.seated` or `.kneel` and tween between them. `rot` is for `Quaternion.fromEulerDegrees(x, y, z)` (checked against the ecs-math formula, max 1-|dot| 5e-6); `quat` is the same rotation as (x, y, z, w).

- **Kneel** (end of transform): right knee down, left knee up, left arm hanging with the fist on the ground. The **right arm is a long crane arm** (upper arm 12.4 m, forearm 18.4 m + hand): its hand is planted palm-down on the floor **behind-left** of the body (fingertips about (10.9, 0, -10.8)), the forearm rises from it as a 29 degree ramp to the elbow behind-right (joint (-10, 9.37, -9), cap top 11.17), and the upper arm rises again at 29 degrees to the back edge of the right shoulder pad. From there a 27 degree ramp on the pad, along the deck's front edge, rises toward +X onto the back deck. Back deck top y 17.0, head top 23.2 (head core 22.6). Ground footprint below y 3 stays within 11 m of the origin except the right forearm/hand (vertex scan of the assembled pose: 0 violations).
- **Seated** (dormant): a hunched **kneel-sit**: knees forward on the floor, shins folded back under the hips, torso pitched -15 degrees (keeps 20 of the 35 degree forward lean), left fist knuckles-down in front-left, **head retracted 5.2 m into the collar** (slides out during the transform). Top 15.9 m, chest core centre y 8.13. The right hand stays planted at the same spot; the elbow is solved so both arm bones keep their length (about 1.3 m lower, 1.2 m further back), so the plates read as forearm armour, not a stair. Lowest points: left foot sole 0.32 m and right palm edge 0.05 m into the floor (hidden). Sightlines to the chest core from eye height at 6/9/12/18 m: clear at 0 and ±20 degrees everywhere and at ±40 degrees; blocked at 6 m / -60 (right thigh) and from +60 degrees at 12 m and beyond (left arm).
- **Sweep:** `upperarm_l` + `forearm_l` rotate about pivot (5.2, 14.0, 1.4), axis (1, 1, 1)/sqrt(3): 0 -> -150 degrees raises the arm (telegraph), -150 -> -200 degrees sweeps it across the back deck (forearm centre from (0.5, 18.7, -3.6) to (-1.9, 17.9, -0.4), clear of the head). Tuned on joint positions in Python; not yet watched in-world.
- **Anchors** (kneel unless noted): `safeStart` (7.93, 2.01, -10.57) r 1.5 on the back of the planted hand; `shoulderCheckpoint` (-6.0, 15.6, 1.8) on the pad; `shoulderZone` (-7.8, 15.0, -5.6)..(4.8, 21.0, 3.4); `ventPlates` (±2.2, 17.0, -4.6); `steamZones` x ±(1.1..3.3), y 16.6..20.5, z -5.5..-3.5; `armZone` = the deck (-4.6, 16.6, -5.5)..(4.6, 20.0, -0.3); `headCore` (0, 22.6, 1.8) r 0.6; `chestCore` kneel (0, 10.31, 1.95), seated (0, 8.44, 1.98), r 0.75; `climbPath` = one point per walk surface (19), fingertips (10.62, 0.52, -10.80) -> elbow cap (-10, 11.17, -9) -> pad (-6.2, 15.6, 0.9) -> pad ramp (-4.35, 16.3, 0.55) -> deck (-3.0, 17.0, -1.0); `jumpGaps` takeoff/landing points; `padRamp` from/to/width.
- **Arena fit:** the planted hand is about 16 m from the arena centre and 4.8 m from the left-back pylon at boss-local (13, 0, -6.5); the elbow (underside about 7.9 m up) is 3.9 m in plan from the right-back pylon at (-13, 0, -6.5).

### Climb route (kneel pose, measured)

Fingers (start, on the floor) -> back of the hand -> forearm: 29 degree ramp of armour plates in 3 runs separated by **2 jump gaps** (0.84 m horizontal, landing 0.48 m higher, warning-red takeoff edge, open slot down to the floor) with **steam-jet grilles** (flush, walkable) at boss-local (3.15, 4.67, -10.15) and (-5.32, 9.39, -9.41), a third grille on the upper-arm ridge at (-8.01, 12.98, -4.69) -> elbow cap (flat octagon with a 1.1 m **railing** on the 4 edges away from both ramps; open toward the forearm and the upper arm) -> upper arm: 29 degree ramp, plates 2 and 3 a **1.3 m narrow ridge** -> back edge of the shoulder pad (checkpoint) -> **pad-to-deck ramp** (27.4 degrees, 1.7 m wide, x -5.7..-3.0 along the deck front edge z -0.3..1.4) -> back deck (railed on every edge except the ramp entry). Rise = step up from the last supported point (so a jump gap counts its real height); tread = path length walked on it (route polyline sampled every 2 cm; on ramps any tread is fine); gap = path length with nothing underfoot; width = standing width across the path; slope = ramp angle. Rules: slope <= 30 degrees, or flat with tread >= 1.0 m; rise <= 0.5 m; gap <= 1.5 m with a landing >= 1.2 m; width >= 1.2 m. **All 19 surfaces pass.** Checked in Blender on the assembled kneel pose: ray down every 0.25 m along the route hits the collider exactly at the walk top and the first visible mesh within 0.15 m (except the 0.02 m slots between fingers); nothing within 9.9 m above any route point; the reported hole at (-5.3, 15.9, -2.8) now hits the shelf collider at 15.6. Not yet re-walked in the Explorer.

| # | Surface | Part | Top y | Rise | Tread | Gap | Width | Slope | Result |
|---|---|---|---|---|---|---|---|---|---|
| 0 | fingers | forearm_r | 1.46 | 0.36 | 1.98 | 0.00 | 3.20 | 29.0 | pass |
| 1 | hand | forearm_r | 2.79 | 0.01 | 2.41 | 0.00 | 3.40 | 29.0 | pass |
| 2 | fore_00 | forearm_r | 3.82 | 0.01 | 1.85 | 0.00 | 2.60 | 29.0 | pass |
| 3 | fore_01 | forearm_r | 4.86 | 0.01 | 1.87 | 0.00 | 2.60 | 29.0 | pass |
| 4 | fore_02 | forearm_r | 5.89 | 0.01 | 1.87 | 0.00 | 2.60 | 29.0 | pass |
| 5 | fore_03 | forearm_r | 7.29 | 0.48 | 1.68 | 0.84 | 2.60 | 29.0 | pass |
| 6 | fore_04 | forearm_r | 8.22 | 0.01 | 1.68 | 0.00 | 2.60 | 29.0 | pass |
| 7 | fore_05 | forearm_r | 9.51 | 0.48 | 1.49 | 0.84 | 2.60 | 29.0 | pass |
| 8 | fore_06 | forearm_r | 10.34 | 0.01 | 1.49 | 0.00 | 2.60 | 29.0 | pass |
| 9 | fore_07 | forearm_r | 11.17 | 0.01 | 1.49 | 0.00 | 2.60 | 29.0 | pass |
| 10 | elbow_cap | forearm_r | 11.17 | 0.01 | 2.95 | 0.00 | 3.20 | 0.0 | pass |
| 11 | upper_00 | upperarm_r | 12.05 | 0.00 | 1.60 | 0.00 | 2.20 | 29.0 | pass |
| 12 | upper_01 | upperarm_r | 12.94 | 0.01 | 1.60 | 0.00 | 2.20 | 29.0 | pass |
| 13 | upper_02 | upperarm_r | 13.83 | 0.01 | 1.60 | 0.00 | 1.30 | 29.0 | pass |
| 14 | upper_03 | upperarm_r | 14.71 | 0.01 | 1.60 | 0.00 | 1.30 | 29.0 | pass |
| 15 | upper_04 | upperarm_r | 15.60 | 0.01 | 1.53 | 0.00 | 2.20 | 29.0 | pass |
| 16 | shoulder_pad | torso | 15.60 | 0.07 | 1.81 | 0.00 | 3.60 | 0.0 | pass |
| 17 | pad_ramp | torso | 17.00 | 0.00 | 2.51 | 0.00 | 1.70 | 27.4 | pass |
| 18 | back_deck | torso | 17.00 | 0.32 | - | 0.00 | 5.20 | 0.0 | pass |

### Renders (scratch dir, not in the repo)

- Kneel, back-right view: the long right arm reads as one continuous ramp: lit armour plates with cyan low edges run from the hand on the floor up the forearm to the octagon cap over the elbow hinge, then up the upper arm to the shoulder pad; twin pistons and hoses under the forearm.
- Kneel, front-right view: the forearm ramp crosses behind the body; the upper arm rises from the elbow behind the right shoulder into the pauldron, whose skirts now hang over the shoulder hub.
- Seated, front-right: a hunched machine sitting on its heels, left fist on the ground like a gorilla, chest core clear between the knees, the long right arm propped behind with the hand still planted.
- Seated, side: knee and ankle hinges read as joints; the right forearm lies behind the body as a sloped armoured limb.

### Arena (unchanged, detail pass not done)

| Path | What it is | Source | Triangles | Size |
|---|---|---|---|---|
| `assets/models/arena_pylon.glb` | Chargeable pylon, 5.6 m; `pylon_core` mesh | `assets/source/arena_pylon.py` | 788 | 44 KB |
| `assets/models/drone_spark.glb` | Spark, the player's arc drone, 0.55 m, faces +Z; `drone_lens` glow mesh, no colliders | `assets/source/drone_spark.py` | 476 | 29 KB |
| `assets/models/arena_gate.glb` | Entrance gate, opening 5.6 x 7.9 m | `assets/source/arena_gate.py` | 1,120 | 65 KB |
| `assets/models/arena_rim.glb` | One 30 degree rim segment (tile 12x), 18 m radius | `assets/source/arena_rim.py` | 212 | 13 KB |
| `assets/models/skyline_tower.glb` | Cooling stack, 19.2 m | `assets/source/skyline_tower.py` | 404 | 23 KB |
| `assets/models/yard_wall.glb` | Engine-yard perimeter wall module, 12 x 9.6 m (16 copies) | `assets/source/yard_wall.py` | 940 | 56 KB |
| `assets/models/yard_ground.glb` | Steel deck plates over the 48 x 48 m yard outside the arena | `assets/source/yard_ground.py` | 1,212 | 67 KB |
| `assets/models/arena_deck.glb` | Arena floor detail: panel seams, hazard ring, socket bolts | `assets/source/arena_deck.py` | 2,896 | 132 KB |
| `assets/models/wreck_head.glb` | Dead titan head (boss_head with dark cores) | `assets/source/yard_wrecks.py` | 2,544 | 143 KB |
| `assets/models/wreck_forearm_l.glb` | Dead titan forearm (boss_forearm_l, dark) | `assets/source/yard_wrecks.py` | 1,552 | 89 KB |
| `assets/models/wreck_thigh_r.glb` | Dead titan thigh (boss_thigh_r, dark) | `assets/source/yard_wrecks.py` | 536 | 33 KB |

Placement: `arena_rim` origin at the arena centre, 12 copies at Y 0, 30, ..., 330 (skip the gate segment); `arena_gate` origin at base centre, walk through along Z; `arena_pylon` footprint radius 1.4 m; `skyline_tower` 4.4 x 4.4 m. The kneeling body stays within 11 m at floor level except the right forearm and planted hand (see Rig, Arena fit).

### Axes

Blender is Z up; GLBs are exported +Y up. **DCL (x, y, z) = (-blender_x, blender_z, -blender_y)**. The titan scripts author in DCL coordinates and convert when each mesh is made. Facing not yet confirmed with an Explorer screenshot.

### Rebuild

Each step is its own BlenderMCP `execute_blender_code` call (`bpy.context` only follows a window scene switch after the call returns; exporting a scene that is not on screen crashed Blender 5.1.2):

1. `import os, sys; os.environ['AWK_REPO'] = r'<repo>'; sys.path.insert(0, r'<repo>\assets\source'); import titan_parts as T; T.build('torso')`; repeat per part (pelvis, torso, head, upperarm_r, forearm_r, upperarm_l, forearm_l, thigh_r, shin_r, thigh_l, shin_l).
2. `bpy.context.window.scene = bpy.data.scenes['awk_titan_torso']`, then in the next call `T.A.finish('awk_titan_torso', 'boss_torso.glb')`. If a mesh name got a `.001` suffix (an old copy still in use), rename the stale mesh and set `o.data.name = o.name` before exporting.
3. Checks: `T.view('kneel')`, then `T.checks()` in the next call (headroom, footprint, triangles); `T.view('seated')` for the dormant pose.
4. `T.A.close_build_scenes()`, then `T.A.purge_build_scenes()` in the next call.

The scripts use their own `awk_*` scenes and never touch other scenes. No `.blend` files are kept.

## Audio (`assets/audio/`)

SFX generated with the ElevenLabs API by `assets/source/audio_eleven.py` (2026-11-26); the music loop is still made in code by `assets/source/audio_synth.py`. The script reads the API key from `%USERPROFILE%\.elevenlabs\key.env` at run time (outside the repo, never logged). Raw takes stay in a scratch dir; finals are mastered by `audio_eleven.py master`: lead silence trimmed to the first sample above -40 dBFS (minus 3 ms), 3 ms fade-in, fade-out over the last 20 % (max 250 ms), gain to -17 LUFS, brickwall limiter, Ogg Vorbis q3 mono 44.1 kHz, re-measured on the encoded file until true peak <= -1.2 dBTP. Ogg Vorbis; SFX mono, music stereo.

### ElevenLabs models, plan and terms

- Models (from `GET /v1/models` and the ElevenLabs docs, 2026-11-26): sound effects **`eleven_text_to_sound_v3`** (newest; `eleven_text_to_sound_v2` is deprecated); voice design **`eleven_ttv_v3`**; text to speech **`eleven_v4`** (newest TTS).
- Account plan tier (`GET /v1/user/subscription`): **starter** (paid). The ElevenLabs pricing page lists "Commercial License" for Starter and above, not for Free. Output made on a paid plan may be used commercially under the ElevenLabs Terms of Service; the owner should keep the subscription record for the generation date.
- Credits used: 662 for the SFX, 250 for the voice, 912 in all (account counter 4,444 → 5,356). SFX: 36 takes at 3 per cue plus a 4th `sfx_charge` take, billed per second of requested duration; voice: 3 design previews and 14 line takes.

### Files

| Path | Cue | Source | Length | Loudness | True peak | Size | License |
|---|---|---|---|---|---|---|---|
| `assets/audio/sfx_hit.ogg` | Player hit: heavy metal impact | ElevenLabs `eleven_text_to_sound_v3` (1.0 s, influence 0.5, take 1 of 3), prompt 'A heavy steel slab slams into a thick iron plate at close range: one hard blunt impact, low thud with a short metallic ring that decays within a second, no music.' | 0.83 s | -17.4 LUFS | -2.1 dBTP | 10 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_boss_hit.ogg` | Core struck: deep crunch + energy discharge | ElevenLabs `eleven_text_to_sound_v3` (1.4 s, influence 0.5, take 3 of 3), prompt 'A sledgehammer-sized steel strike crunches into a cracked glass and metal power core, close: deep crunching impact followed by a crackling electrical discharge that fizzles out, no music.' | 1.36 s | -17.6 LUFS | -1.8 dBTP | 16 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_charge.ogg` | Pylon/vent charging hum | ElevenLabs `eleven_text_to_sound_v3` (2.0 s, influence 0.5, take 1 of 4), prompt 'A large electrical capacitor bank charging up: a low steady electric hum that rises smoothly in pitch and intensity over two seconds, ending at a bright tense whine, no impact, no music.' | 1.98 s | -17.1 LUFS | -5.0 dBTP | 20 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_shield_break.ogg` | Energy dome shattering | ElevenLabs `eleven_text_to_sound_v3` (1.6 s, influence 0.5, take 2 of 3), prompt 'A large dome of crackling electrical energy shatters: a sharp crack, a burst of tinkling glassy fragments and a falling electric zap, then a low boom fading out, no music.' | 1.60 s | -17.0 LUFS | -2.2 dBTP | 17 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_steam_warn.ogg` | Steam telegraph: pressure hiss build-up | ElevenLabs `eleven_text_to_sound_v3` (0.7 s, influence 0.5, take 2 of 3), prompt 'High-pressure steam building up inside a thick metal pipe: a short hiss that rises quickly in pitch and pressure, cut off at its peak, no music.' | 0.68 s | -17.1 LUFS | -5.3 dBTP | 10 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_steam.ogg` | High-pressure steam blast (2 s steam-on) | ElevenLabs `eleven_text_to_sound_v3` (2.0 s, influence 0.5, take 3 of 3), prompt 'A big industrial steam valve blasts open at close range: loud roaring high-pressure white-noise hiss for two seconds that tapers off at the end, no music.' | 1.97 s | -17.4 LUFS | -4.1 dBTP | 20 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_rumble.ogg` | Machine shudder, attack telegraph | ElevenLabs `eleven_text_to_sound_v3` (1.5 s, influence 0.5, take 2 of 3), prompt 'A giant steel machine several storeys tall shudders: deep low rumble with heavy metal plates rattling and groaning, swelling then settling, no music.' | 1.45 s | -17.1 LUFS | -1.8 dBTP | 13 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_arm_sweep.ogg` | Huge metal limb whoosh | ElevenLabs `eleven_text_to_sound_v3` (1.2 s, influence 0.5, take 3 of 3), prompt 'A huge steel arm the size of a bus swings past at speed: a deep heavy air whoosh passing left to right with a faint metal creak, no impact, no music.' | 1.18 s | -17.5 LUFS | -1.3 dBTP | 13 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_vent_break.ogg` | Vent grille bursting, shrapnel | ElevenLabs `eleven_text_to_sound_v3` (1.4 s, influence 0.5, take 3 of 3), prompt 'A thick steel vent grille bursts outward under pressure: violent metal snap, bolts popping, steel shrapnel scattering and clattering on a metal floor, a short burst of steam, no music.' | 1.34 s | -17.4 LUFS | -1.3 dBTP | 15 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_victory.ogg` | Titan powering down, final clang | ElevenLabs `eleven_text_to_sound_v3` (3.0 s, influence 0.5, take 2 of 3), prompt 'A colossal steel machine powering down: electric hum and servos winding down in pitch, slowing to silence, then one final very heavy deep metal clang that rings out, no music.' | 2.97 s | -17.0 LUFS | -3.2 dBTP | 24 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_transform.ogg` | Titan rising to its knee: servos, groan | ElevenLabs `eleven_text_to_sound_v3` (5.0 s, influence 0.5, take 1 of 3), prompt 'A giant steel robot slowly rises to one knee: heavy hydraulic servos whirring, deep metal groaning and creaking under strain, large plates shifting and locking into place with heavy clunks, no music.' | 4.79 s | -17.1 LUFS | -1.3 dBTP | 37 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_step_metal.ogg` | One footstep on thick plate (optional) | ElevenLabs `eleven_text_to_sound_v3` (0.6 s, influence 0.5, take 2 of 3), prompt 'One heavy boot footstep on a thick steel deck plate, close: a dull solid thud with a faint low metallic ring, no music.' | 0.59 s | -17.3 LUFS | -1.3 dBTP | 8 KB | ElevenLabs Starter, commercial use |
| `assets/audio/sfx_laser.ogg` | Spark drone fires a bolt (replaced `sfx_arc_fire`, which read as a soft snap) | Code-synthesized, `assets/source/audio_synth.py` `sfx_laser` (detuned saw pair diving 2.6 kHz to 420 Hz, sub kick, noise zap). Checked by measurement and spectrogram; owner approved by ear 2026-11-28 | 0.26 s | -19.5 LUFS (padded), RMS -15.2 dB | -2.2 dBFS | 6 KB | MIT (this repo) |
| `assets/audio/sfx_arc_hit.ogg` | Bolt lands on a core | ElevenLabs `eleven_text_to_sound_v3` (0.6 s, influence 0.5, take 2 of 2, picked by measurement only), prompt 'A bolt of electricity strikes a thick armored glass power core: a crisp sizzling impact with a short glassy crackle and a small electric pop, no music.' | 0.60 s | -17.2 LUFS | -1.6 dBTP | 9 KB | ElevenLabs Starter, commercial use |
| `assets/audio/music_boss.ogg` | Boss loop, D Phrygian, 150 BPM, 32 bars in 4 sections (tension, stabs, full fight, taiko break), sidechained gallop bass, brass stabs, anvil hits, risers; seamless loop; played at volume 0.3; owner approved by ear 2026-11-28 | Code: `assets/source/audio_synth.py` (`music_boss`) | 51.2 s | -13.3 LUFS | -4.0 dBFS | 610 KB | Original, MIT |
| `assets/audio/spike_beep.wav` | Spike test tone (explorer spike, not played by the game) | earlier spike | - | - | - | 18 KB | Original, MIT |

SFX takes were picked by measurement and by looking at waveform + log spectrogram sheets of every take (envelope matching the cue: one clean onset for impacts, a mid-file swell for the sweep and rumble, final transients for the victory clang). `sfx_charge`: none of the 4 takes is a clean monotonic rise; take 1 (tonal hum that swells to about 1.2 s and eases off) was the closest, take 4 (a reworded prompt) came back near silent. Replace it if it does not read as charging in game.

Checks (ffmpeg 9.0.1, 2026-11-26, on the encoded `.ogg`): EBU R128 integrated loudness and true peak (`ebur128=peak=true`): SFX -17.0 to -17.6 LUFS, true peak -1.3 to -5.3 dBTP; time to the first sample above -40 dBFS 2.1-9.0 ms on every SFX (limit 20 ms); every file under 40 KB. **Not done: listening with earshot (not installed on this machine), and no human has listened yet.** The owner should listen to every file once before submission.

### Boss voice

- Voice: **Awakenz Titan**, voice id `Uv2lpnpTdmFhV8DeZ04r`, an original voice made with ElevenLabs voice design (`eleven_ttv_v3`, round 1 of 1, preview 3 of 3); no cloning, no reference audio. Design prompt: 'An ancient colossal machine speaking: a very deep, slow, calm and resonant male-register voice with a slight metallic grain, measured and fatalistic, never shouting, studio quality.' Preview text: 'You woke me. It was always coming. You found the seam, so did the others. Everything climbs before it falls. So the count ends. Well done.'
- Preview picked by measurement (no listening): lowest median pitch (about 61 Hz against 86 and 269 Hz) and darkest spectral centroid (about 960 Hz against 1,350-1,650 Hz).
- Lines: `eleven_v4`, stability 0.5, similarity 0.75. Mastered by `audio_eleven.py master <take> <out> vo`: lead silence trimmed, trailing silence cut to 120 ms, +3 dB low shelf at 140 Hz, two short slapback echoes (11 and 23 ms, 0.18 / 0.10) for a metallic body, 45 Hz high-pass, -16 LUFS, limiter, Ogg Vorbis q2 mono. The `speed` setting did not shorten `rise` (all three takes about 4.45 s of speech); its pause between the two sentences was cut from 0.55 s to about 0.2 s (`ffmpeg -filter_complex "[0]atrim=0:1.36,asetpts=PTS-STARTPTS[a];[0]atrim=start=1.68,asetpts=PTS-STARTPTS[b];[a][b]acrossfade=d=0.02"` on take 1); the words are untouched. **`vo_rise.ogg` is 4.20 s, over the 4 s limit.**
- Credits for the voice (design + 14 line takes): 250. All ElevenLabs audio together: 912 credits.

| Path | Trigger and line | Source | Length | Loudness | True peak | Size | License |
|---|---|---|---|---|---|---|---|
| `assets/audio/vo_intro.ogg` | fight starts: "You woke me. It was always coming." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 2 of 2, speed 1.15) | 3.86 s | -16.2 LUFS | -2.8 dBTP | 33 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_shield.ogg` | first shield break: "You found the seam. So did the others." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1) | 3.66 s | -16.2 LUFS | -2.9 dBTP | 31 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_hit_1.ogg` | boss hit: "Noted." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1) | 0.85 s | -16.3 LUFS | -2.6 dBTP | 10 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_hit_2.ogg` | boss hit: "It changes nothing." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1) | 1.87 s | -16.0 LUFS | -3.1 dBTP | 18 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_rise.ogg` | transform: "Then climb. Everything climbs before it falls." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1 of 3, mid pause shortened) | 4.20 s | -16.3 LUFS | -2.7 dBTP | 38 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_death_1.ogg` | player dies: "Down again." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1) | 1.50 s | -16.2 LUFS | -2.8 dBTP | 14 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_death_2.ogg` | player dies: "The floor keeps everyone." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1) | 2.29 s | -16.3 LUFS | -2.9 dBTP | 21 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_death_3.ogg` | player dies: "Rest. I can wait." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1) | 2.21 s | -16.4 LUFS | -2.6 dBTP | 22 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_shoulder.ogg` | player reaches the shoulder: "Closer. As if closer matters." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1) | 3.46 s | -16.2 LUFS | -2.7 dBTP | 32 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_final.ogg` | final blow phase: "Go on. I counted to this." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1) | 2.63 s | -16.2 LUFS | -2.6 dBTP | 24 KB | ElevenLabs Starter, commercial use |
| `assets/audio/vo_defeat.ogg` | victory: "So the count ends. Well done." | ElevenLabs `eleven_v4`, voice `Uv2lpnpTdmFhV8DeZ04r` (take 1) | 3.12 s | -16.2 LUFS | -3.0 dBTP | 28 KB | ElevenLabs Starter, commercial use |

VO checks (same ffmpeg method): -16.0 to -16.4 LUFS, true peak -2.4 to -3.1 dBTP, lead 3.7-8.3 ms (limit 30 ms), every file under 40 KB, spectrograms of raw vs processed looked at (word gaps kept). Words were not checked by speech recognition and **no one has listened yet**.

Total `assets/`: about 2.9 MB.
