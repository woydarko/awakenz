# Assets

All models and audio in this repo are original work made for Awakenz (no AI 3D generation, no ForgeGUI, no third-party packs). License: MIT with the repo.

## Models (`assets/models/`)

Made in Blender 5.1.2 through BlenderMCP by bpy scripts in `assets/source/`. Flat PBR materials, **no textures**. GLB (glTF 2.0 binary), no Draco, +Y up, metres.

### Boss: giant kneeling titan (11 parts)

Built by `assets/source/titan_parts.py` from the pose, route and anchors in `assets/source/titan_rig.py` (pure Python; `python assets/source/titan_rig.py` regenerates `assets/models/boss_rig.json` and prints the route table). Every part is **authored in the kneeling pose**: its GLB origin is its joint, so kneel pos = joint and kneel rot = 0. Triangles: visible meshes after triangulation, counted in Blender at export; collider triangles in brackets.

| Path | Part | Meshes | Triangles | Size |
|---|---|---|---|---|
| `boss_pelvis.glb` | hips, belt, hip balls, rear exhausts | `boss_pelvis` | 672 | 43 KB |
| `boss_torso.glb` | hunched chest, back carapace, **back deck**, both shoulder pads, pad steps | `boss_torso`, `core_chest_housing`, `core_chest`, `vent_l`, `vent_r`, `torso_collider` | 2,580 (+48) | 152 KB |
| `boss_head.glb` | helm, visor, crest fins, horns, crown core | `boss_head`, `core_head` | 800 | 50 KB |
| `boss_upperarm_r.glb` | right upper arm + walkway plate to the pad | `boss_upperarm_r`, `upperarm_r_collider` | 460 (+12) | 30 KB |
| `boss_forearm_r.glb` | right gauntlet column, planted hand, 31 spiral step plates, elbow cap | `boss_forearm_r`, `forearm_r_collider` | 5,124 (+424) | 312 KB |
| `boss_upperarm_l.glb` | left upper arm (sweeps) | `boss_upperarm_l` | 404 | 25 KB |
| `boss_forearm_l.glb` | left forearm + fist (sweeps) | `boss_forearm_l` | 520 | 33 KB |
| `boss_thigh_r.glb` / `boss_thigh_l.glb` | thighs with plates and pistons | one mesh each | 208 / 208 | 15 / 15 KB |
| `boss_shin_r.glb` / `boss_shin_l.glb` | shins, knee guards, feet | one mesh each | 440 / 528 | 28 / 34 KB |

**Boss total: 11,944 triangles** (budget 40,000) + 484 collider triangles, 739 KB. The old `boss_legs`, `boss_arm_l`, `boss_arm_r` GLBs and the old part scripts are deleted; `boss_torso` and `boss_head` keep their names with new content. `src/scene/boss.ts` still loads the old files until the scene is moved to the new rig.

Materials (stable names): `boss_metal` `#2B3440`, `boss_metal_dark` `#1A2129`, `boss_trim` `#4A5664`, `boss_trim_worn` `#6B7785` (edge wear strips), `vent_grille` `#11161C`, `core_emissive` (chest core only), `core_head_emissive` (head core only), `eye_emissive` (visor), `seam_emissive` (cyan `#22D3EE`: riser seam on every climb step, chest seams, deck edge, elbow cap), `warning_emissive` (red `#FF5A36`: pad lips, vent tops, vent stand-spot marks), `collider` (only on `_collider` meshes). Emission strength 2.5-4 (`KHR_materials_emissive_strength`).

Colliders: `forearm_r_collider` (fingers, hand, 31 plates, octagonal elbow cap), `upperarm_r_collider` (walkway), `torso_collider` (shoulder pad, 2 steps, back deck). Same boxes as the visible walk surfaces (the visible ones are 0.04-0.05 m bevelled versions). Set `invisibleMeshesCollisionMask` to physics. The rest of the body has no collider: use `visibleMeshesCollisionMask` or primitives where the player must not pass through a limb.

### Rig (`assets/models/boss_rig.json`)

Boss-local DCL axes (x right, y up, z forward; boss faces +Z; boss right = -X), metres, degrees, origin on the floor under the pelvis. Parts are flat: set each entity to `parts.<p>.seated` or `.kneel` and tween between them. `rot` is for `Quaternion.fromEulerDegrees(x, y, z)` (checked against the ecs-math formula, max 1-|dot| 5e-6); `quat` is the same rotation as (x, y, z, w).

- **Kneel** (end of transform): right knee down, left knee up, right hand planted palm-down (fingers z 9.9-11.8), left arm hanging with the fist on the ground. Back deck top y 17.0, head top 23.2 (head core 22.6). Ground footprint below y 3 stays within 11 m of the origin except the planted hand (vertex scan of the assembled pose: 0 violations).
- **Seated** (dormant): 15.9 m tall, cross-legged, forearms standing as pillars beside the body with knuckles down, torso pitched -20 degrees. The **head is retracted 5.2 m into the collar** (only crown and visor show) and slides out during the transform; without that the 6.6 m head made the seated titan 19 m tall. Chest core centre y 8.44. Sightline rays from eye height 1.6 m at 6/9/12/18 m in front: clear from every angle within ±40 degrees of straight ahead and from ±60 degrees at 9 m and beyond; blocked when nearly side-on (±80 degrees) by the forearm pillars and at 6 m / ±60 degrees by a shin.
- **Sweep:** `upperarm_l` + `forearm_l` rotate about pivot (5.2, 14.0, 1.4), axis (1, 1, 1)/sqrt(3): 0 -> -150 degrees raises the arm (telegraph), -150 -> -200 degrees sweeps it across the back deck (forearm centre from (0.5, 18.7, -3.6) to (-1.9, 17.9, -0.4), clear of the head). Tuned on joint positions in Python; not yet watched in-world.
- **Anchors** (kneel unless noted): `safeStart` (-5.6, 0.95, 8.9) r 1.5 on the back of the hand; `shoulderCheckpoint` (-6.0, 15.6, 1.8) on the pad, outside `armZone` and the steam zones; `shoulderZone` (-7.6, 15.0, -5.6)..(4.8, 21.0, 3.4); `ventPlates` (±2.2, 17.0, -4.6); `steamZones` x ±(1.1..3.3), y 16.6..20.5, z -5.5..-3.5; `armZone` = the deck (-4.6, 16.6, -5.5)..(4.6, 20.0, -0.3); `headCore` (0, 22.6, 1.8) r 0.6 (about 5.3 m from an eye on the deck front edge, 8.4 m from the pad); `chestCore` kneel (0, 10.31, 1.95), seated (0, 8.44, 1.98), r 0.75; `climbPath` 15 points from the hand to the pad.

### Climb route (kneel pose, measured)

Hand (safe start) -> 31 armour plates spiralling 2.3 turns up the right gauntlet (27 degrees apart, path radius 2.4 m) -> elbow cap -> walkway on the upper arm -> shoulder pad (checkpoint) -> 2 steps -> back deck. All walk surfaces are flat tops (slope 0). Rise = step up from the previous surface; tread = path length walked on the surface before the next one takes over (route polyline sampled every 2 cm); gap = path length on neither; width = standing width across the path (plates: outside the gauntlet). Rules: rise <= 0.5 m, tread >= 1.0 m, gap <= 1.5 m, width >= 1.2 m. **All 39 surfaces pass.** Headroom (ray straight up from each route point to the first visible mesh, assembled kneel pose in Blender): minimum **2.58 m** (plate 20, under the upper arm), otherwise 3.0 m or more. Not yet walked in the Explorer.

| # | Surface | Part | Top y | Rise | Tread | Gap | Width | Slope | Result |
|---|---|---|---|---|---|---|---|---|---|
| 0 | fingers | forearm_r | 0.48 | 0.48 | 1.41 | 0.00 | 1.90 | 0 | pass |
| 1 | hand | forearm_r | 0.95 | 0.47 | 1.24 | 0.00 | 3.40 | 0 | pass |
| 2 | plate_00 | forearm_r | 1.39 | 0.44 | 1.26 | 0.00 | 1.35 | 0 | pass |
| 3 | plate_01 | forearm_r | 1.84 | 0.44 | 1.12 | 0.00 | 1.35 | 0 | pass |
| 4 | plate_02 | forearm_r | 2.28 | 0.44 | 1.12 | 0.00 | 1.36 | 0 | pass |
| 5 | plate_03 | forearm_r | 2.73 | 0.44 | 1.12 | 0.00 | 1.37 | 0 | pass |
| 6 | plate_04 | forearm_r | 3.17 | 0.44 | 1.12 | 0.00 | 1.39 | 0 | pass |
| 7 | plate_05 | forearm_r | 3.61 | 0.44 | 1.12 | 0.00 | 1.40 | 0 | pass |
| 8 | plate_06 | forearm_r | 4.06 | 0.44 | 1.12 | 0.00 | 1.41 | 0 | pass |
| 9 | plate_07 | forearm_r | 4.50 | 0.44 | 1.12 | 0.00 | 1.43 | 0 | pass |
| 10 | plate_08 | forearm_r | 4.94 | 0.44 | 1.12 | 0.00 | 1.44 | 0 | pass |
| 11 | plate_09 | forearm_r | 5.39 | 0.44 | 1.12 | 0.00 | 1.45 | 0 | pass |
| 12 | plate_10 | forearm_r | 5.83 | 0.44 | 1.12 | 0.00 | 1.47 | 0 | pass |
| 13 | plate_11 | forearm_r | 6.28 | 0.44 | 1.12 | 0.00 | 1.48 | 0 | pass |
| 14 | plate_12 | forearm_r | 6.72 | 0.44 | 1.12 | 0.00 | 1.49 | 0 | pass |
| 15 | plate_13 | forearm_r | 7.16 | 0.44 | 1.12 | 0.00 | 1.51 | 0 | pass |
| 16 | plate_14 | forearm_r | 7.61 | 0.44 | 1.12 | 0.00 | 1.52 | 0 | pass |
| 17 | plate_15 | forearm_r | 8.05 | 0.44 | 1.12 | 0.00 | 1.53 | 0 | pass |
| 18 | plate_16 | forearm_r | 8.49 | 0.44 | 1.12 | 0.00 | 1.55 | 0 | pass |
| 19 | plate_17 | forearm_r | 8.94 | 0.44 | 1.12 | 0.00 | 1.56 | 0 | pass |
| 20 | plate_18 | forearm_r | 9.38 | 0.44 | 1.12 | 0.00 | 1.57 | 0 | pass |
| 21 | plate_19 | forearm_r | 9.82 | 0.44 | 1.12 | 0.00 | 1.59 | 0 | pass |
| 22 | plate_20 | forearm_r | 10.27 | 0.44 | 1.12 | 0.00 | 1.60 | 0 | pass |
| 23 | plate_21 | forearm_r | 10.71 | 0.44 | 1.12 | 0.00 | 1.61 | 0 | pass |
| 24 | plate_22 | forearm_r | 11.16 | 0.44 | 1.12 | 0.00 | 1.63 | 0 | pass |
| 25 | plate_23 | forearm_r | 11.60 | 0.44 | 1.12 | 0.00 | 1.64 | 0 | pass |
| 26 | plate_24 | forearm_r | 12.04 | 0.44 | 1.12 | 0.00 | 1.65 | 0 | pass |
| 27 | plate_25 | forearm_r | 12.49 | 0.44 | 1.12 | 0.00 | 1.67 | 0 | pass |
| 28 | plate_26 | forearm_r | 12.93 | 0.44 | 1.12 | 0.00 | 1.68 | 0 | pass |
| 29 | plate_27 | forearm_r | 13.38 | 0.44 | 1.12 | 0.00 | 1.69 | 0 | pass |
| 30 | plate_28 | forearm_r | 13.82 | 0.44 | 1.12 | 0.00 | 1.70 | 0 | pass |
| 31 | plate_29 | forearm_r | 14.26 | 0.44 | 1.12 | 0.00 | 1.70 | 0 | pass |
| 32 | plate_30 | forearm_r | 14.71 | 0.44 | 1.59 | 0.00 | 1.70 | 0 | pass |
| 33 | elbow_cap | forearm_r | 15.15 | 0.44 | 2.85 | 0.00 | 3.20 | 0 | pass |
| 34 | upperarm_walk | upperarm_r | 15.15 | 0.00 | 1.10 | 0.00 | 1.40 | 0 | pass |
| 35 | shoulder_pad | torso | 15.60 | 0.45 | 3.62 | 0.00 | 3.60 | 0 | pass |
| 36 | pad_step_1 | torso | 16.07 | 0.47 | 1.09 | 0.00 | 2.40 | 0 | pass |
| 37 | pad_step_2 | torso | 16.53 | 0.47 | 1.75 | 0.00 | 2.40 | 0 | pass |
| 38 | back_deck | torso | 17.00 | 0.47 | - | 0.00 | 5.20 | 0 | pass |

### Renders (scratch dir, not in the repo)

- Kneel, front-right three-quarter view: titan on one knee, the huge right gauntlet planted with cyan-edged plates spiralling up it to the shoulder, red-lipped shoulder pads, two vent stacks with red tops on the back deck, glowing visor, core on the crown.
- Seated, front-right: hulking crouch with both fists down like pillars, head sunk into the collar with only the visor and crown showing, chest core clearly visible above the crossed legs.

### Arena (unchanged, detail pass not done)

| Path | What it is | Source | Triangles | Size |
|---|---|---|---|---|
| `assets/models/arena_pylon.glb` | Chargeable pylon, 5.6 m; `pylon_core` mesh | `assets/source/arena_pylon.py` | 788 | 44 KB |
| `assets/models/arena_gate.glb` | Entrance gate, opening 5.6 x 7.9 m | `assets/source/arena_gate.py` | 1,120 | 65 KB |
| `assets/models/arena_rim.glb` | One 30 degree rim segment (tile 12x), 18 m radius | `assets/source/arena_rim.py` | 212 | 13 KB |
| `assets/models/skyline_tower.glb` | Cooling stack, 19.2 m | `assets/source/skyline_tower.py` | 404 | 23 KB |

Placement: `arena_rim` origin at the arena centre, 12 copies at Y 0, 30, ..., 330 (skip the gate segment); `arena_gate` origin at base centre, walk through along Z; `arena_pylon` footprint radius 1.4 m; `skyline_tower` 4.4 x 4.4 m. Pylon ring radius 14 stays more than 4 m clear of the kneeling body at floor level (11 m).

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

Made entirely in code by `assets/source/audio_synth.py` (numpy/scipy synthesis, no recorded samples, fixed seeds). Rebuild: `python assets/source/audio_synth.py <scratch_dir>` (needs ffmpeg with libvorbis). Ogg Vorbis, 44.1 kHz; SFX mono, music stereo.

| Path | What it is | Source | License | Length | Loudness | True peak | Size |
|---|---|---|---|---|---|---|---|
| `assets/audio/music_boss.ogg` | Boss loop, D minor, 120 BPM, 24 bars (sections A/B/C), seamless loop | `audio_synth.py` (`music_boss`) | Original, MIT | 48.0 s | -18.2 LUFS | -4.2 dBTP | 553 KB |
| `assets/audio/sfx_hit.ogg` | Heavy metal impact (thump, plate modes, click) | `audio_synth.py` | Original, MIT | 0.9 s | -19.1 LUFS | -2.9 dBTP | 8 KB |
| `assets/audio/sfx_charge.ogg` | Pylon/vent charge, two-octave rising buzz | `audio_synth.py` | Original, MIT | 2.0 s | -15.1 LUFS | -2.9 dBTP | 17 KB |
| `assets/audio/sfx_shield_break.ogg` | Shield shatter: crack, falling zap, glass shards, boom | `audio_synth.py` | Original, MIT | 1.4 s | -19.8 LUFS | -2.0 dBTP | 13 KB |
| `assets/audio/sfx_steam.ogg` | Steam vent blast (matches 2 s steam-on) | `audio_synth.py` | Original, MIT | 2.0 s | -14.3 LUFS | -3.2 dBTP | 20 KB |
| `assets/audio/sfx_victory.ogg` | Victory sting, D major arpeggio into a held chord | `audio_synth.py` | Original, MIT | 3.2 s | -19.6 LUFS | -3.5 dBTP | 22 KB |
| `assets/audio/sfx_rumble.ogg` | Arm-sweep telegraph rumble, swelling | `audio_synth.py` | Original, MIT | 1.6 s | -15.0 LUFS | -2.9 dBTP | 9 KB |
| `assets/audio/spike_beep.wav` | Spike test tone (from the explorer spike, not part of this set) | earlier spike | Original, MIT | - | - | - | 18 KB |

Checks (ffmpeg 9.0.1, 2026-11-25): EBU R128 integrated loudness and true peak (`ebur128=peak=true`); time to the first sample above -40 dBFS is ≤ 2.1 ms on every file (limit 20 ms); music loop seam: the sample step across the loop point (0.008) is below the 99th-percentile step inside the file (0.046), so there is no click; spectrograms inspected by eye. **Not done: listening with earshot (not installed on this machine), and no human has listened yet.** The owner should listen to all seven once before submission. SFX loudness spans -14 to -20 LUFS; balance them in `audio.ts` volume if one sticks out.

Total `assets/`: about 1.6 MB.
