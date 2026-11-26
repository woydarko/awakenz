# Assets

Models and the music loop are original work made for Awakenz (no AI 3D generation, no ForgeGUI, no third-party packs), MIT with the repo. Sound effects and the boss voice are AI-generated with ElevenLabs (Starter plan, commercial license; details in the Audio section); the boss voice is an original designed voice, not a clone.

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
| `assets/audio/music_boss.ogg` | Boss loop, D minor, 120 BPM, 24 bars, seamless loop (unchanged) | Code: `assets/source/audio_synth.py` (`music_boss`) | 48.0 s | -18.2 LUFS | -4.2 dBTP | 553 KB | Original, MIT |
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

Total `assets/`: about 1.6 MB.
