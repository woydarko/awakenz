# Architecture

## System purpose
A single-player boss fight that runs as a Decentraland SDK7 scene in a 3x3-parcel World (see PRD). Everything runs in the player's client; there is no backend in the core scope. Constraints: Decentraland scene sandbox (no DOM, no WebGL), scene limits, deploy freeze after 2026-11-30 23:59 UTC.

## Stack decisions
| Layer | Selected technology | Reason | Constraints |
| --- | --- | --- | --- |
| Frontend (game) | Decentraland SDK7 (`@dcl/sdk`, latest at scaffold time), TypeScript, ECS | Required by the jam; code-first approach A | Sandbox runtime; rendering by the Decentraland explorer |
| HUD | React-ECS (`@dcl/sdk/react-ecs`) in `src/ui.tsx` | Built into SDK7 | One `setUiRenderer`; JSX only in `.tsx`; visible only inside the scene |
| Game logic | Pure TypeScript module, no `@dcl` imports | Unit-testable outside the explorer | Must be deterministic: `step(state, input, dt)` |
| Backend/API | None (core). Stretch F-12: Decentraland authoritative Multiplayer Server (beta) | No server needed for a single-player fight | Stretch only; beta SDK branch `auth-server` |
| Database | None (core). Stretch F-12: server `Storage` | See DATABASE.md | |
| Authentication | None in game. Deploy is signed by the owner's MetaMask wallet | No accounts needed to play | Owner signs each deploy |
| Hosting | RGL-managed Decentraland World via `worlds-content-server.decentraland.org` | Jam rule | Deploy rights revoked after the deadline; World name pending |
| Assets | GLB (glTF 2.0) built procedurally in Blender (BlenderMCP bpy scripts), or primitives; audio MP3/OGG | Solo, AI/free assets | < 90k triangles, textures <= 1024 px, no Draco, total < 40 MB |
| Tests | Node built-in test runner on the logic module (Proposal - needs verification after scaffold) | No new dependency | Node v26 type stripping; import paths must work for both esbuild and Node |

## System boundaries
- Client owns: everything. Game state, damage, timers, HUD, audio, teleport/respawn. State is per client; other avatars in the World do not share the fight.
- Server owns: nothing in core. Stretch F-12: leaderboard validation and storage.
- External services own: Decentraland explorer (rendering, input, avatar physics), Worlds content server (hosting), itch.io (submission), GitHub (source). If the explorer behaves differently than expected (moving platforms, teleport), the fallback is in the design doc risk list.
- Out of scope: wallets, tokens, NFTs, multiplayer sync, analytics.

## Request and data flow
Per frame (one ECS system, `fightSystem`):
1. Explorer updates `engine.PlayerEntity` Transform and input state.
2. `fightSystem(dt)` reads player position, `inputSystem` (E held, click events queued by `pointerEventsSystem` callbacks), arena-trigger flags.
3. It calls `step(state, input, dt)` from `src/logic/fight.ts`, which returns the next `FightState` and a list of `FightEvent`s (e.g. `PylonCharged`, `ShieldBroken`, `PlayerHit`, `PhaseChanged`, `Respawn`, `Victory`).
4. `src/scene/*` applies events: tweens, material swaps, audio, teleport (`movePlayerTo`, unverified), particles.
5. `src/ui.tsx` renders the HUD from the current `FightState` (read-only).
Failure: if an event handler throws, it is logged with `console.error` and the fight continues; the logic state is never mutated by the scene layer.

## Interfaces
- `step(state: FightState, input: FrameInput, dt: number): { state: FightState; events: FightEvent[] }` (pure).
- `FrameInput`: `{ playerPos: {x,y,z}, inArena: boolean, holdingE: boolean, clickedCoreChest: boolean, clickedCoreHead: boolean, playAgain: boolean }`.
- `FightState` (sketch): `phase: 'idle'|'intro'|'p1'|'transform'|'p2'|'final'|'victory'`, `bossHp: 0..4`, `round: 1|2`, `hearts: 0..3`, `invulnUntil`, `pylons: [{charge, charged}]`, `shieldDownUntil`, `attacks` (active ring/slam), `vents: [{progress, broken}]`, `steamOn`, `armSweep`, `checkpoint`, `deathsInPhase`, `assist`, `elapsedMs`, `deaths`.
- Events/jobs: none outside the frame loop.

## Project structure
Approved with the bundle (details left to the builder):
```
scene.json            # title, description, parcels 3x3, spawnPoints, worldConfiguration.name
package.json          # sdk-commands scripts
src/index.ts          # main(): build arena + boss, register systems and UI
src/logic/            # pure TS: constants.ts, fight.ts (step), hazards.ts (ring/slam/steam math)
src/scene/            # arena.ts, boss.ts, effects.ts, audio.ts: entities + event handlers
src/systems/fight.ts  # per-frame system that bridges explorer -> logic -> scene
src/ui.tsx            # React-ECS HUD
assets/models/        # boss parts, arena GLBs
assets/audio/         # music + SFX
tests/                # node --test files for src/logic
docs/                 # this bundle + hackathon state (public, no secrets or wallet addresses)
```

## Operations
- Environments: local preview (`npm run start`, Creator Hub Play), mobile preview (`npm run start -- --mobile`), production = RGL World. No staging World. Until the RGL World name arrives, all verification runs in local preview; `worldConfiguration.name` is filled when it arrives.
- Configuration: `scene.json` `worldConfiguration.name` = RGL World name. No env vars, no secrets.
- Deployment: `npm run deploy -- --target-content https://worlds-content-server.decentraland.org`, owner signs in MetaMask. Walking skeleton deployed by 2026-11-26 22:00 +0700 (if the World is assigned by then). Redeploys before the deadline are allowed. Last planned deploy 2026-11-30 20:00 +0700; **no deploy after 2026-11-30 23:59 UTC**.
- Rollback: redeploy the previous git tag before the deadline only.
- Logs/monitoring: `console.log` in preview; Creator Hub/CLI limit warnings; manual playtests. Scale limits: per-client game, no server load.

## Decisions and unknowns
- Confirmed (owner): approach A code-first SDK7; RGL World; solo; AI/free assets.
- Approved with the bundle: project structure above; Node test runner (command still to verify); 3x3 parcels.
- Unknowns: RGL World name and parcel/storage limits (owner); moving-platform behavior, teleport API, Tween/AudioSource exact APIs, mobile hold-E input (Claude, spike on build day 1).
