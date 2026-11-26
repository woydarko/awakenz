Task: titan model fixes from the Explorer review of d157874 (owner: fix all). Same lane, rules and contract as `docs/hackathon/orca/spec-titan.md` (read it again): Blender via BlenderMCP only, short calls, edit only `assets/models/**`, `assets/source/**`, `docs/assets.md` (model sections). Keep `boss_rig.json` field names; the coordinator regenerates `src/scene/rig.ts` from it, so every pose/anchor change goes into the json in the same commit.

Priority order (M1 + M2 first; the cut rule is 2026-11-28 06:00 +0700, aim for M1+M2 committed by 2026-11-27 18:00):
- **M1 Climb reads as parkour.** The right arm stands like a pole and the 31 plates spiral round it like a hanging spiral staircase. Change the kneel pose: the right forearm becomes a **ramp at about 25-30 degrees** from the planted hand on the floor up to the elbow; the climb steps are **flat armour plates lying on the forearm's surface** (no cantilevered plates), then the upper arm up to the shoulder pad. Same walk rules (slope <= 30 degrees or steps <= 0.5 m rise with >= 1 m tread, gaps <= 1.5 m, width >= 1.2 m), colliders matching, measured route table in `docs/assets.md`.
- **M2** The planted hand looks detached from the forearm (gap near the floor). Close it.
- **M3** The left shoulder pad is a thin plate floating above the arm. Attach it and give it thickness.
- **M4** Seated pose: the climb plates already read as a staircase and the silhouette does not read as a seated robot. The plates should read as ordinary arm armour until the kneel pose; make the seated silhouette clearly a hunched, sitting machine.
- **M5** Still boxy. Add bevels/chamfers and shape variety: cylinder joints, pistons, cables/hoses, layered plates, not only bolts and strips. Budget unchanged (boss < 40,000 triangles).

The coordinator animates parts in the scene (arm raise/slam about the shoulder joint, torso breathing/flinch about the hip, head yaw about the neck, collapse), so keep pivots at the joints and keep the part split unless you tell me otherwise.

Report: plain message to the coordinator (orca orchestration send --to term_c5e9ac5d-4e21-4674-a576-9614f0f85025), not worker_done: commits, what changed per item M1-M5, the new route table (pass/fail), triangle totals, anchor changes (old -> new numbers), and what is still not met.
