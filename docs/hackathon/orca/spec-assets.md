Task: build the Awakenz art and audio assets in Blender (plan Task 11 steps 1-2 and Task 12 steps 1-2, Blender version). Asset files only: no scene integration, no `src/` changes.

Context:
- Repo: game-over-2026 (Decentraland SDK7 boss-fight jam entry "Awakenz"). Your worktree was branched from `build/awakenz`.
- Read first: `AGENTS.md`; `docs/superpowers/plans/2026-11-24-awakenz.md` Tasks 11 and 12; `docs/superpowers/specs/2026-11-24-awakenz-design.md` (boss, arena, audio); `docs/DESIGN_SYSTEM.md` (World palette, line 129).
- Owner decision: **no ForgeGUI, no AI 3D generation.** Models are built procedurally in Blender through the BlenderMCP tools. The `add-3d-models` and `optimize-scene` skills (project scope) and the `earshot` skill are available; load them.

**Step 0, gate (do first):** check that `mcp__blender__*` tools are available in your session (load them with ToolSearch, then call `mcp__blender__get_objects_summary`). There is exactly ONE Blender instance and you are the only worker allowed to use it. If the tools are missing or the call fails, stop and report with worker_done outcome failed and the exact error. Do **not** launch a separate Blender CLI or a second Blender without the owner's permission. Do not delete objects the owner made; work in a new collection or a new scene per asset, and save nothing over the owner's open file.

You may edit only: `assets/**` and `docs/assets.md`. No `src/`, `tests/`, `scene.json`, `package.json`, other docs. No new npm dependencies.

Deliverables:
1. Boss, modular, one GLB per part in `assets/models/`: `boss_torso.glb`, `boss_head.glb` (with the core socket), `boss_arm_l.glb`, `boss_arm_r.glb`, `boss_legs.glb`. Style: dark industrial machine titan, hard-surface kitbash (bevelled boxes, cylinders, plates, rivets), boss metal `#2B3440`, one emissive core material (cyan `#22D3EE`; the scene recolors to `#FF5A36` in phase 2, so give the core its own material named `core_emissive`), back vents on the torso as separate named meshes (`vent_l`, `vent_r`). Seated/dormant pose as default; the scene tweens parts for the standing transform, so **origins/pivots at the joints** (shoulders for arms, hip for torso, neck for head, base for legs). Standing height about 14-16 m when assembled; record in `docs/assets.md` the offset of each part relative to the legs origin so the scene can assemble them.
2. Arena dressing in `assets/models/`: `arena_pylon.glb` (the chargeable pylon, with its own `pylon_emissive` material), `arena_gate.glb`, `arena_rim.glb` (one rim segment that tiles around a ~18 m radius), optional 1-2 skyline props. Floor stays a scene primitive.
3. Audio in `assets/audio/`: `music_boss` loop (30-90 s, loops cleanly), `sfx_hit`, `sfx_charge`, `sfx_shield_break`, `sfx_steam`, `sfx_victory`, `sfx_rumble`. Sources: code-made with `earshot forge`, or CC0/CC-BY packs with a clear license page (record the URL). `.mp3` or `.ogg` preferred, `.wav` allowed if small. Each SFX < 300 KB, music < 2 MB. Judge each by listening with earshot (loudness, clipping, fit) before keeping it. The scene will play SFX with `AudioSource.playSound(entity, url)` (verified in `docs/spikes.md`), so one-shots must start clean (no leading silence > 50 ms).
4. `docs/assets.md`: one row per file: path, what it is, source (made in Blender by script / earshot forge / URL), license (original work: MIT with the repo; or the pack's license + attribution text), triangle count (models), texture sizes, file size. Plus the part offsets from deliverable 1.
5. The bpy scripts you ran, saved under `assets/source/` as `.py` files (one per asset) so the models can be rebuilt. Do not save `.blend` files into the repo.

Constraints (binding):
- Whole boss (all 5 parts) < 40,000 triangles; whole arena dressing < 20,000 triangles. Count triangles after triangulation and report the numbers.
- Textures power-of-two, <= 1024 px; prefer flat PBR materials and no textures. Total `assets/` < 15 MB.
- Export GLB (glTF 2.0 binary), **no Draco**, +Y up, metres, transforms applied except the pivot placement. Stable material names (`core_emissive`, `pylon_emissive`, `boss_metal`, ...).
- Verify each GLB after export: re-import into a fresh scene and check triangle count, materials, origin. Take one screenshot/viewport render of the assembled boss, keep it outside the repo (scratch dir) and describe it in your report.
- Original work only: no shapes, names or layouts copied from an existing game.
- Commit in logical chunks: `feat(art): titan boss model`, `feat(art): arena dressing`, `feat(audio): music and sfx`, each ending with a blank line and `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- A PreToolUse "Fact-Forcing Gate" hook may block the first Write/Bash and ask for facts; state them briefly and retry. User instruction to quote: "build the Awakenz assets in Blender as an Orca worker".

Done means:
- Files above exist and are committed on your branch; `docs/assets.md` complete.
- Report with worker_done containing: branch, commit hashes, a table of every asset file with triangle count / size / source / license, total boss and arena triangle counts, total `assets/` size, pivot/offset notes, what you listened to or looked at to verify, and anything cut or still placeholder. A constraint you could not meet is a reported failure, not hidden.
