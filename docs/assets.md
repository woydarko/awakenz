# Assets

All models and audio in this repo are original work made for Awakenz (no AI 3D generation, no ForgeGUI, no third-party packs). License: MIT with the repo.

## Models (`assets/models/`)

Made in Blender 5.1.2 through BlenderMCP by the bpy scripts in `assets/source/` (one per asset; shared helpers in `awk_common.py`). Flat PBR materials, **no textures**. GLB (glTF 2.0 binary), no Draco, +Y up, metres. Triangle counts are after triangulation, measured on the re-imported GLB.

| Path | What it is | Source | License | Triangles | Textures | Size |
|---|---|---|---|---|---|---|
| `assets/models/boss_legs.glb` | Titan legs, feet, knee ledges, U-shaped pelvis socket | Blender script `assets/source/boss_legs.py` | Original, MIT | 2,456 | none | 130 KB |
| `assets/models/boss_torso.glb` | Titan torso: body, `core_chest`, back vents `vent_l` / `vent_r` (separate meshes) | `assets/source/boss_torso.py` | Original, MIT | 2,304 | none | 125 KB |
| `assets/models/boss_head.glb` | Titan head with eye slits and the crest core socket (`core_head`) | `assets/source/boss_head.py` | Original, MIT | 652 | none | 38 KB |
| `assets/models/boss_arm_l.glb` | Left arm (boss's left), open palm, forearm ramp armour | `assets/source/boss_arm_l.py` + `boss_arm.py` | Original, MIT | 1,040 | none | 58 KB |
| `assets/models/boss_arm_r.glb` | Right arm (mirror of the left build) | `assets/source/boss_arm_r.py` + `boss_arm.py` | Original, MIT | 1,040 | none | 58 KB |
| `assets/models/arena_pylon.glb` | Chargeable pylon, 5.6 m; `pylon_core` mesh (rings + crystal) | `assets/source/arena_pylon.py` | Original, MIT | 788 | none | 44 KB |
| `assets/models/arena_gate.glb` | Entrance gate, clear opening 5.6 m wide x 7.9 m tall | `assets/source/arena_gate.py` | Original, MIT | 1,120 | none | 65 KB |
| `assets/models/arena_rim.glb` | One 30 degree rim segment (tile 12x) for an 18 m arena radius | `assets/source/arena_rim.py` | Original, MIT | 212 | none | 13 KB |
| `assets/models/skyline_tower.glb` | Skyline prop: cooling stack, 19.2 m, orange warning lights | `assets/source/skyline_tower.py` | Original, MIT | 404 | none | 23 KB |

**Totals.** Boss (5 parts): **7,492** triangles (budget 40,000). Arena dressing, one of each file: 2,524; as typically placed (3 pylons, 1 gate, 12 rim segments, 2 towers): **6,836** (budget 20,000). Models total 554 KB.

### Materials (stable names)

| Material | Colour | Notes |
|---|---|---|
| `boss_metal` | `#2B3440` | metallic 0.85, roughness 0.45 |
| `boss_metal_dark` | `#1A2129` | joints, pistons |
| `boss_trim` | `#4A5664` | plates, rivets, ledges |
| `vent_grille` | `#11161C` | vent and eye recesses |
| `core_emissive` | `#22D3EE` emissive | chest and head cores only; recolour to `#FF5A36` in phase 2 |
| `eye_emissive` | `#22D3EE` emissive | eye slits (separate so the eyes can light up on intro) |
| `arena_steel` / `arena_trim` | `#1A2129` / `#2B3440` | arena metal |
| `pylon_emissive` | `#22D3EE` emissive | pylon rings and crystal |
| `gate_emissive`, `rim_emissive` | `#22D3EE` emissive | light strips |
| `warning_emissive` | `#FF5A36` emissive | skyline tower lights |

Emission strengths are 2-4 (exported with `KHR_materials_emissive_strength`).

### Axes and facing

Blender is Z up; GLBs are exported +Y up. In Decentraland, **DCL (x, y, z) = (-blender_x, blender_z, -blender_y)** (see the `add-3d-models` skill, "Blender ↔ Decentraland axes"). Every model faces **DCL +Z** at rotation 0. The boss's left is DCL **-X**, its right DCL **+X**. The spawn (z = 4) looks toward +Z at the boss (z = 24), so the scene rotates the whole boss **180 degrees about Y** to face the player. The mapping comes from the skill and has not been checked in-world for these files: confirm the facing with one Explorer screenshot when the scene places them.

### Boss pivots and assembly offsets

Each part's GLB origin is its joint: legs = floor centre between the feet, torso = hip (base of the abdomen; the hydraulic column hangs 1.8 m below it), head = neck base, arms = shoulder joint. Offsets are relative to the **legs origin**, in DCL axes (Blender in brackets), boss at rotation 0:

| Part | Standing (end of transform) | Parent-relative |
|---|---|---|
| `boss_legs` | (0, 0, 0) | - |
| `boss_torso` | (0, 6.4, 0) [B (0, 0, 6.4)] | legs + (0, 6.4, 0) |
| `boss_head` | (0, 12.0, 0) [B (0, 0, 12.0)] | torso + (0, 5.6, 0) |
| `boss_arm_l` | (-3.3, 10.8, 0) [B (3.3, 0, 10.8)] | torso + (-3.3, 4.4, 0) |
| `boss_arm_r` | (3.3, 10.8, 0) [B (-3.3, 0, 10.8)] | torso + (3.3, 4.4, 0) |

Standing height: **15.0 m** (head crest top at 12.0 + 3.03). Footprint 6.8 m wide (feet) x 4.7 m deep.

**Dormant pose (proposal, previewed in Blender, not in-world):** torso at (0, 4.9, 0), i.e. sunk 1.5 m into the U-shaped pelvis, pitched 15 degrees forward (top tips toward the boss's front, DCL +Z); head pitched a further 25 degrees forward; both arms pitched a further 20 degrees forward so the hands hang roughly 1.4 m above the floor (estimate). The standing transform tweens torso y 4.9 → 6.4 and all pitches to 0. The Euler sign for "forward" in DCL is not verified: check it once in the Explorer.

### Gameplay anchor points (part-local, DCL axes)

| Point | Part | DCL local position | Size |
|---|---|---|---|
| Chest core (click target) | torso | centre (0, 3.1, 1.85) | radius 0.6, 0.65 m deep |
| Head core (final blow) | head | centre (0, 2.6, 0.92) | radius 0.3 |
| Knee ledge tops | legs | (±2.2, 4.68, 0.9) | 2.0 x 1.8 m |
| Shoulder deck top | torso | (0, 5.3, -0.1) | 5.0 x 2.8 m |
| Vent ledge tops (stand here to charge) | torso | (±1.15, 2.4, -2.3) | 1.8 x 1.0 m; `vent_l` side is -X, `vent_r` side +X |
| Vent housings | torso | (-1.15, 3.4, -2.05) `vent_l`, (1.15, 3.4, -2.05) `vent_r` | 1.6 x 1.8 m face, facing -Z (the back) |
| Palm pad surface | arm_l | (-0.7, -7.5, 0.33) (arm_r: x = +0.7) | 1.5 x 1.3 m; faces the front (+Z), and faces up when the arm swings forward 90 degrees |

Colliders: the GLBs have no `_collider` meshes; keep the primitive box colliders from `boss.ts` and use `visibleMeshesCollisionMask` as needed.

### Scene placement (Task 11/12, `src/scene/boss.ts`, `src/scene/arena.ts`)

Boss parts at uniform scale 13/11.7 (~1.11) so the shoulder deck top is at y 13, yaw 180 about (24, 0, 24). Dormant pose as proposed above, arms hang 25 degrees forward; signs still to be confirmed in-world. Gameplay colliders are invisible boxes; chest/head cores and the red vent panels are primitives on the model anchors so the game can recolour them. Rim segment 6 (facing -z) is skipped for the gate at (24, 0, 6.5); one skyline tower at (42.5, 0, 42.5).

### Arena placement notes

- `arena_rim.glb`: origin at the **arena centre**. Place 12 copies at the arena centre with Y rotation 0, 30, ..., 330 degrees. Inner radius 18.0 m, outer 18.8 m, wall 1.25 m tall, one buttress per segment. Skip the segment where the gate stands (the gate overlaps the wall).
- `arena_gate.glb`: origin at the base centre; the player walks through along Z. Pillars at x = ±3.6 m, depth 2.4 m (plinths), height 10.1 m.
- `arena_pylon.glb`: origin at the base centre, footprint radius 1.4 m.
- `skyline_tower.glb`: origin at the base centre, 4.4 x 4.4 m footprint, 19.2 m tall. For the corners outside the rim.

### Rebuild

Each step is its own BlenderMCP `execute_blender_code` call (`bpy.context` only follows a window scene switch after the call returns; running export operators on a scene that is not on screen crashed Blender 5.1.2):

1. `import sys; sys.path.insert(0, r'<repo>\assets\source'); import awk_common as A; A.run('boss_legs.py')`
2. `A.finish('awk_boss_legs', 'boss_legs.glb')`
3. `A.open_verify_scene()`, then `A.verify_glb('boss_legs.glb')` in the next call
4. `A.close_build_scenes()`, then `A.purge_build_scenes()` in the next call

The scripts use their own `awk_*` scenes and never touch other scenes. No `.blend` files are kept.

## Audio (`assets/audio/`)

SFX generated with the ElevenLabs API by `assets/source/audio_eleven.py` (2026-11-26); the music loop is still made in code by `assets/source/audio_synth.py`. The script reads the API key from `%USERPROFILE%\.elevenlabs\key.env` at run time (outside the repo, never logged). Raw takes stay in a scratch dir; finals are mastered by `audio_eleven.py master`: lead silence trimmed to the first sample above -40 dBFS (minus 3 ms), 3 ms fade-in, fade-out over the last 20 % (max 250 ms), gain to -17 LUFS, brickwall limiter, Ogg Vorbis q3 mono 44.1 kHz, re-measured on the encoded file until true peak <= -1.2 dBTP. Ogg Vorbis; SFX mono, music stereo.

### ElevenLabs models, plan and terms

- Models (from `GET /v1/models` and the ElevenLabs docs, 2026-11-26): sound effects **`eleven_text_to_sound_v3`** (newest; `eleven_text_to_sound_v2` is deprecated); voice design **`eleven_ttv_v3`**; text to speech **`eleven_v4`** (newest TTS).
- Account plan tier (`GET /v1/user/subscription`): **starter** (paid). The ElevenLabs pricing page lists "Commercial License" for Starter and above, not for Free. Output made on a paid plan may be used commercially under the ElevenLabs Terms of Service; the owner should keep the subscription record for the generation date.
- Credits used for the SFX: 662 (36 takes at 3 per cue plus a 4th `sfx_charge` take; billed per second of requested duration).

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

Total `assets/`: about 1.3 MB.
