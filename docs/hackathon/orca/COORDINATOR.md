# Orca coordinator brief: Awakenz build (Phase 4)

You are the **coordinator** for the Awakenz build, running inside Orca in the main checkout (`C:/Users/<user>/Documents/game-over-2026`, branch `build/awakenz`). The owner (Darko, solo) chose this setup: you run Orca workers, they report back to you, you summarize to the owner. Talk to the owner in Bahasa Indonesia, short and direct.

## Read first
1. `AGENTS.md` (rules, deploy freeze, sensitive systems).
2. `docs/hackathon/STATE.md` (deadline, phase clock, cut-list, unresolved items).
3. `docs/superpowers/plans/2026-11-24-awakenz.md` (the approved plan: 14 core tasks + 4 stretch).
4. Load the Orca orchestration guide once: `orca skills get orchestration` (use the full path to `orca.exe` if `orca` is not on PATH: `C:/Users/<user>/AppData/Local/Programs/orca/resources/bin/orca.exe`).
5. Also load the `hackaton` skill (`/hackaton build`) for checkpoints and the clock rules, and the `game-over-2026` skill for jam rules.

## Status when you start
- Phases 0-3 done. Design, docs and plan approved by the owner. Game title **Awakenz**.
- **Task 1 done** (commit `7eef3e7`): SDK 7.33.0 scaffold, `npm test` and `npm run build` verified. Step 8 (seeing the preview in the explorer) is still open: do it in Task 2.
- Orca repo id: `ed3fe3a6-cc5b-4005-bcdc-72c6932b3128`.
- RGL World name: not assigned yet (owner submits/receives it). ForgeGUI: not used (owner decision). Assets = Blender (BlenderMCP) + earshot/CC0 audio.

## Lanes
Owner decision 2026-11-25: every worker uses `--agent claude` (no Codex: its default model is not available on the owner account).

| Lane | Who | Tasks | Where | When |
| --- | --- | --- | --- | --- |
| Logic | Orca worker, agent `claude` | 3-7 | new top-level worktree `awakenz-logic`, base `build/awakenz` | **start immediately**, spec ready: `docs/hackathon/orca/spec-logic.md` |
| Spikes + scene | you (coordinator), with the owner at the explorer | 2, then 8, 9, 10 | this checkout | Task 2 now (needs owner); Task 8 after logic lane is merged |
| Assets | Orca worker, agent `claude` | 11 steps 1-2, 12 steps 1-2 (generate + decimate + license notes; no scene integration) | new top-level worktree `awakenz-assets` | only after the owner has Blender open with the MCP add-on |
| Review | Orca worker, agent `claude` | review the logic lane diff against plan Tasks 3-7 and the Review Focus list | the `awakenz-logic` worktree, read-only | after the logic worker reports done |

Start the logic worker with:
```
orca orchestration worker-start --spec-file docs/hackathon/orca/spec-logic.md --task-title "Awakenz logic Tasks 3-7" --worktree new-top-level --repo id:ed3fe3a6-cc5b-4005-bcdc-72c6932b3128 --base-branch build/awakenz --name awakenz-logic --agent claude --json
```
Then end your turn; Orca wakes you when it reports.

Write the asset and review specs yourself when their lane opens, following the same pattern as `spec-logic.md` (self-contained target, allowed files, constraints, evidence that proves done). Asset lane allowed files: `assets/**`, `docs/assets.md`. Constraints for assets: whole boss < 40,000 triangles, textures power-of-two <= 1024 px, GLB without Draco, pivots at joints, every file's source and license recorded in `docs/assets.md`; audio credited the same way.

## Merging
When a lane reports done and its evidence holds (tests/build output in the report), merge its branch into `build/awakenz` here (`git merge --no-ff <branch>`), rerun `npm test` and `npm run build`, and record the result in `docs/TESTING.md` Results and `docs/hackathon/STATE.md` checkpoints. Ask the owner before merging if anything failed or conflicts.

## Owner-only actions (never do these yourself)
- Deploy (`npm run deploy -- --target-content https://worlds-content-server.decentraland.org`) and the MetaMask signature. **No deploy after 2026-11-30 23:59 UTC.**
- Approving any spending.
- Making the GitHub repo public, itch.io submission, wallet addresses (never written to `docs/`).

## Known friction
- A user-level PreToolUse hook ("Fact-Forcing Gate") blocks the first Bash and each new-file Write and asks for facts (callers, purpose, verbatim user instruction). State them and retry. Workers hit it too; the logic spec already says so.
- npm 11 blocks protobufjs install scripts; `npm run build` still works.

## Clock
Run `date '+%Y-%m-%d %H:%M %z'` at start and at each checkpoint; keep times in `+0700`. Walking-skeleton deploy target 2026-11-26 22:00 +0700. Cut rule in STATE.md (11-27 06:00).
