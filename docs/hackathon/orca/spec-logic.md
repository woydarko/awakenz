Task: implement Tasks 3, 4, 5, 6 and 7 of the Awakenz implementation plan (pure game logic, TDD), one commit per task.

Context:
- Repo: game-over-2026 (Decentraland SDK7 boss-fight jam entry "Awakenz"). Your worktree was branched from `build/awakenz`, which already has Task 1 done (scaffold, `npm test`, `npm run build` verified).
- Read first, in this order: `AGENTS.md`, `docs/superpowers/plans/2026-11-24-awakenz.md` (Global Constraints, Review Focus, Tasks 3-7 are your spec; follow their tests, names, signatures and constant values exactly), `docs/superpowers/specs/2026-11-24-awakenz-design.md` ("The fight", "Player rules", "Damage and detection"), `docs/PRD.md` F-03..F-11.
- Use the superpowers test-driven-development skill: for each task write the failing tests listed in the plan, run `npm test` and see them fail, implement, run `npm test` and see them pass, then commit.

You may edit only: `src/logic/**` and `tests/**`. Do not touch `src/index.ts`, `scene.json`, `package.json`, `tsconfig.json`, `docs/**` or anything else. No new npm dependencies.

Constraints (from the plan, binding):
- `src/logic/` imports nothing from `@dcl/*` or other `src/` folders. Erasable TypeScript only (no `enum`, `namespace`, constructor parameter properties), because tests run with `node --test` type stripping (Node v26).
- Imports inside `src/` and from tests use explicit `.ts` extensions (e.g. `import { step } from '../src/logic/fight.ts'`).
- All tunables in `src/logic/constants.ts` with units in the name; tests reference constants, not literals, for positions.
- `step()` never mutates its input state.
- Commit messages exactly as the plan's Step 5 of each task, each ending with a blank line and `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- A PreToolUse "Fact-Forcing Gate" hook may block the first Write/Bash and ask you to state facts (callers, purpose, user instruction). State them briefly and retry; the user instruction to quote is: "implement Tasks 3-7 of the Awakenz plan as an Orca worker".

Your worktree has no `node_modules`: run `npm install` once before `npm run build` (npm may warn that protobufjs install scripts were blocked; that is expected and the build still works). `npm test` needs no dependencies.

Also run `npm run build` once after Task 7 (it type-checks `src/`, including `src/logic`). It must exit 0.

Done means:
- 5 commits on your branch (Tasks 3, 4, 5, 6, 7) in order.
- Final `npm test` shows all tests passing (0 failed) and `npm run build` exits 0. A non-zero exit from either is a Task failure: report it, do not hide it.
- Report back with worker_done containing: branch name, the 5 commit hashes with subjects, the final `npm test` summary lines (tests/pass/fail counts), the `npm run build` result, the list of exported functions/types/constants you created, any plan deviation and why, and any spec ambiguity you resolved yourself.
