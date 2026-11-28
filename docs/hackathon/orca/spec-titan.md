Task: rebuild the Awakenz boss in Blender as a giant kneeling titan whose body is the phase-2 climb (redesign brief sections 1-3). Asset files only: no `src/`, no tests.

Context:
- Repo: game-over-2026 (Decentraland SDK7 boss fight "Awakenz"). Worktree branched from `build/awakenz`.
- Read first: `AGENTS.md`; `docs/hackathon/orca/spec-redesign.md` (the owner's brief, binding); `docs/assets.md` (current models, materials, scripts, the BlenderMCP crash lessons in "Rebuild"); `docs/DESIGN_SYSTEM.md` (palette); `src/logic/constants.ts` (what the game needs to know about the body). Skills: `add-3d-models`, `optimize-scene` (project scope).
- Reuse `assets/source/awk_common.py` and the existing part scripts as the starting point. Scripts read the repo root from the `AWK_REPO` env var (default cwd); never write absolute user paths into files.
- Owner decision: models built procedurally in Blender via BlenderMCP. No ForgeGUI, no AI 3D generation, no third-party packs. Original design: do not copy any existing game's boss.

**Step 0, gate:** load the `mcp__blender__*` tools and call `mcp__blender__get_objects_summary`. One Blender instance, you are its only user. Inspect the open scene first; do not touch the owner's objects, do not save the owner's file, do not start another Blender. Keep every `execute_blender_code` call short (well under 60 s): one build step per call, scene switch and export in separate calls (an export on a scene not shown in the window crashed Blender twice). If the MCP stops answering, send an escalation and continue with what does not need Blender.

You may edit only: `assets/models/**`, `assets/source/**`, `docs/assets.md`. Audio is another worker's lane: do not touch `assets/audio/**`.

## Pose and scale contract
Axes: DCL (x right, y up, z forward), boss-local, origin on the floor under the boss's pelvis, boss facing +Z (the scene turns it 180 degrees and places it). Boss right = -X.
- **Seated (phase 1, dormant):** 14-16 m tall, chest core centre 8-10 m up, core visible and clickable from anywhere in front (z > 0) within 18 m.
- **Kneeling (phase 2, end of the transform):** left knee up, right knee down, **right hand planted palm-down on the floor in front** (fingers about 9-12 m in front of the origin, z > 0), left arm free at the side. Back deck (top of the shoulders/upper back, walkable) at y 17-18 m; head top about 24 m.
- Ground footprint below y 3 stays within 11 m of the origin, except the planted hand (up to 12 m in front).
- Split into parts with pivots at the joints so the scene can tween seated -> kneeling by moving/rotating whole parts (no skinning). Suggested: pelvis, thigh_l, shin_l, thigh_r, shin_r, torso, head, upperarm_l, forearm_l (+hand), upperarm_r, forearm_r (+hand). Fewer parts are fine if both poses still look right.

## Climb route (the kneeling pose IS the level)
Order: right hand (back of hand / fingers at floor level) = safe start -> right forearm armour plates -> elbow -> right upper arm plates -> right shoulder pad (flat top, >= 3 x 3 m) = shoulder checkpoint -> back deck with 2 vents -> head core reachable/clickable from the shoulder pad or the front edge of the back deck. The left arm sweeps across the back deck (pivot at the left shoulder).
- Walk surfaces: slopes <= 30 degrees, or steps <= 0.5 m high with >= 1 m treads; gaps <= 1.5 m; landing ledges >= 1.2 m wide. Visible plates/ridges are the steps.
- Every walk surface has an invisible collider mesh in the same GLB as its part, named `<something>_collider` (Decentraland treats `_collider` meshes as invisible physics+pointer colliders). Colliders are simple boxes/ramps matching the visible surface within 0.1 m. No floating slabs that are not part of the body.
- Verify in Blender by measurement, not by eye: assemble the kneeling pose and compute, along the route, each step's rise, tread, slope and gap. Put that table in `docs/assets.md`. Any rule broken = fix it or report it.

## Detail and budget
Real hard-surface detail: panel lines, bevelled armour plates, rivets/bolts, vents with grilles, cables/pistons at joints, emissive seams (cyan `#22D3EE` core/seam materials; red `#FF5A36` warning accents), edge wear via a second darker/lighter trim material. Keep material names stable and give the cores their own materials (`core_emissive` chest, `core_head_emissive` head) so the scene can recolour or overlay them. Whole boss < 40,000 triangles after triangulation; no textures unless they earn it (power of two, <= 1024 px); no Draco; GLB +Y up, metres.

## Deliverables
1. GLBs in `assets/models/boss_*.glb` (replace the old boss files; delete parts that no longer exist). Arena files stay unless you have time left (lower priority; same rules).
2. `assets/models/boss_rig.json`, machine-readable, boss-local DCL axes, metres/degrees:
   - `parts`: for each GLB: `{ "file", "seated": {"pos":[x,y,z], "rot":[ex,ey,ez]}, "kneel": {...} }` (Euler XYZ degrees, applied to the part's GLB origin; flat, not parented).
   - `sweep`: `{ "part", "pivot":[x,y,z], "axis":[x,y,z], "fromDeg", "toDeg" }` for the left arm sweep across the back deck (which parts rotate with it).
   - `anchors` (kneel pose unless noted): `safeStart` (centre + radius on the hand), `shoulderCheckpoint` (on the pad, outside the sweep), `shoulderZone` (box covering pad + back deck), `ventPlates` (2 centres, the stand spot on the deck at each vent), `steamZones` (2 boxes, each containing its plate's stand spot), `armZone` (box the sweep passes through on the deck), `headCore` (centre + radius, kneel), `chestCore` (centre + radius, seated and kneel), `climbPath` (ordered list of points from safeStart to shoulderCheckpoint).
3. `docs/assets.md`: per-file triangles/size/materials, the route measurement table, the rig summary, a render of seated and kneeling poses (kept in a scratch dir outside the repo, described in words).
4. `assets/source/*.py`: the scripts, rebuildable.
5. Commits: `feat(art): giant kneeling titan`, then smaller follow-ups; each ending with a blank line and `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

Deadline: route walkable as built by **2026-11-27 18:00 +0700** so the coordinator can integrate before the cut at 2026-11-28 06:00. Report progress with an orchestration message when the kneeling blockout + colliders exist (before the detail pass), so integration can start early.

A PreToolUse "Fact-Forcing Gate" hook may ask for facts before the first Write/Bash; state them and retry. User instruction to quote: "rebuild the Awakenz titan in Blender as an Orca worker".

Done means: worker_done with branch, commits, triangle table, total boss triangles, route measurement table (pass/fail per rule), `boss_rig.json` summary, and anything cut. A rule you could not meet is reported, not hidden.
