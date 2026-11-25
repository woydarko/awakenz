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

Total `assets/`: about 1.3 MB.
