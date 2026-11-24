# Worker spec: review the Awakenz logic lane (read-only)

Target: review branch `solouza/awakenz-logic` (commits f9701ff..ae2bd61 on top of 5348aa7) against plan Tasks 3-7 and the plan's Review Focus list. You are in the `awakenz-logic` worktree. **Read-only: do not edit, commit, or push anything.**

Read first: `AGENTS.md`; `docs/superpowers/plans/2026-11-24-awakenz.md` (Global Constraints, Review Focus, Tasks 3-7); `docs/superpowers/specs/2026-11-24-awakenz-design.md` ("The fight", "Player rules", "Damage and detection"); `docs/PRD.md` F-03..F-11. Then `git diff 5348aa7..HEAD`.

Check:
1. Every Review Focus item in the plan.
2. Global Constraints: `src/logic/` has no `@dcl/*` or other `src/` imports; erasable TS only (no `enum`, `namespace`, parameter properties); explicit `.ts` imports; tunables only in `constants.ts` with units in names; `step()` never mutates its input (look for shared nested arrays/objects in `copyState`).
3. Rule correctness vs design: hearts, invulnerability, respawn/checkpoints, pylons + shield window + drain, ring/slam hit math, assist, transform at HP threshold, vents + steam, arm sweep, final blow, victory time. Flag off-by-one, dt clamping, timer edge cases, and states that can softlock the fight.
4. Tests: do they assert behavior (not just run)? Missing cases for the rules above?
5. The worker's self-declared deviations and ambiguity choices (listed below): agree or object, with reason.

Worker-declared deviations: `copyState()` instead of `structuredClone` (Tasks 3-6 commits don't build alone); `pickPylon()` added because plan PYLON_POS are ~24 m apart; extra `dist3d`, `PYLON_RING_RADIUS_M=14`, `TRANSFORM_AT_HP=2`; PYLON_POS[0] equals CHECKPOINT_POS.arena. Ambiguities: leaving arena pauses logic but not the timer; in-flight attacks finish during shield window; death resets unfinished pylon/vent progress and ends shield window; steam starts OFF 3 s; arm telegraph at period-1.5 s; p2 floor always respawns; drain targets last charged pylon; transform clears attacks.

Evidence (proves done): run `npm test` and `npm run build` (run `npm install` first if `node_modules` is missing; npm 11 warning about protobufjs scripts is expected) and include the summary lines. A non-zero exit is a finding to report, not a reason to fix it.

Report with worker_done: verdict (approve / approve with fixes / block), then findings ranked by severity, each with `file:line`, the concrete failing scenario, and a suggested fix. Keep it under 60 lines. A PreToolUse "Fact-Forcing Gate" hook may block your first shell command; state the facts and retry. User instruction to quote: "review the Awakenz logic lane as an Orca worker".
