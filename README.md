# Awakenz

AUGUR, the Engine That Waits, is a sleeping machine titan that wakes up mid-fight: break its shield from the ground, then climb its body to destroy it. One boss fight, under 5 minutes, built for the Decentraland Game Over 2026 jam (SDK7, Worlds).

World: **rgl14.dcl.eth**. Open `decentraland://?realm=rgl14.dcl.eth` with the Decentraland Explorer installed, or type `/goto rgl14.dcl.eth` in the in-world chat.

## How to play

1. Walk through the gate into the arena. AUGUR wakes up.
2. **Phase 1:** stand next to a pylon and hold **E** to charge it. Charge all 3 to drop the shield, then **click the chest core**. Jump the shockwave ring, step out of the red slam circle.
3. **Phase 2 (at half HP):** the floor is electrified and AUGUR rises. Climb the steps to its shoulders, walk to the back, and hold **E** on each vent plate between steam bursts (the vents flash white just before steam).
4. **Final blow:** click the head core.

Controls: **WASD** move, **Shift** run, **Space** jump, **hold E** charge, **click** strike. 3 hearts; at 0 you respawn at the last checkpoint and the boss keeps its damage.

## Run locally

```bash
npm install
npm test          # game rules (node --test)
npm run start     # local preview
```

`npm run build` type-checks and bundles. Deploys to the World are signed by the owner in MetaMask.

## How it is built

- `src/logic/`: pure TypeScript fight rules (phases, pylons, attacks, climb hazards), no `@dcl` imports, unit tested in `tests/`.
- `src/systems/fight.ts`: feeds player input into the rules each frame and turns events into visuals and sound.
- `src/scene/`: arena, boss, effects, audio. `src/ui.tsx`: React-ECS HUD.
- Docs: `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DESIGN_SYSTEM.md`, `docs/TESTING.md`, `docs/assets.md`.

## Credits

- Design, direction and playtesting: Darko.
- Code: written with AI coding assistance (Claude, Anthropic, via Claude Code).
- 3D models: original, built procedurally in Blender 5.1 by Python (`bpy`) scripts in `assets/source/`, written and run by an AI coding agent (Claude) through BlenderMCP. No AI 3D-generation models and no third-party asset packs. Details and triangle counts: `docs/assets.md`.
- Music: original, synthesized in code (`assets/source/audio_synth.py`, numpy) by the same AI coding agent.
- Fonts: Cinzel (The Cinzel Project Authors) and Barlow Semi Condensed (The Barlow Project Authors), SIL Open Font License 1.1, from Google Fonts; licence texts in `assets/fonts/`.
- Sound effects and boss voice: AI-generated with ElevenLabs (sound effects model and an original designed voice, no cloning; Starter plan with commercial license). Boss lines written for this game. Details: `docs/assets.md`.
- Decentraland SDK7 (`@dcl/sdk`).

## License

MIT, see `LICENSE`. Covers the code, models and music. ElevenLabs-generated audio is used under the ElevenLabs terms for the owner's plan.
