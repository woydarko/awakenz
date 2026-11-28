# Awakenz

AUGUR, the Engine That Waits, is a sleeping machine titan that wakes up mid-fight: break its shield from the ground, then climb its body to destroy it. One boss fight, under 5 minutes, built for the Decentraland Game Over 2026 jam (SDK7, Worlds).

World: **rgl14.dcl.eth**. Open `decentraland://?realm=rgl14.dcl.eth` with the Decentraland Explorer installed, or type `/goto rgl14.dcl.eth` in the in-world chat.

## How to play

1. Walk through the gate into the arena. AUGUR wakes up.
2. **Phase 1, the floor.** Stand next to a pylon (a cyan ring on the floor shows its range) and hold **E** until it turns amber and crackles. Charge all 3 to drop the shield, then shoot the chest core with **Spark**, your drone (click). It takes 6 bolts; an amber triangle marks the core. While you work, AUGUR cycles three attacks: a **shockwave** (jump the low wave, then run to the cyan gap in the energy wall behind it), a **slam** (scrap drops on the red circle under you) and **debris rain** (five circles, scrap on each). Every time the shield comes back, AUGUR smashes the pylons and new ones rise elsewhere.
3. **Phase 2, the climb.** At half health AUGUR rises and plants a hand. Run to the cyan beacon over the hand before the countdown ends: then the floor goes live. Climb the arm (steam jets and a slapping hand, each warned in red first), reach the back deck and hold **E** on both vent plates between steam bursts. Keep off the red blade that sweeps the deck; the cyan spot on the shoulder pad is safe.
4. **Last stand.** The head core opens and seals in a cycle: shoot it while it is open (10 bolts). The free hand smashes wherever you stand (a closing red circle), and the sweep keeps coming.

Controls: **WASD** move, **Shift** run, **Space** jump, **hold E** charge, **click** Spark fires at the reticle. If the camera cannot pitch up far enough, face the open core and fire: Spark aims for it. 3 hearts; at 0 you respawn at the last checkpoint and the boss keeps its damage. Dying twice in a phase slows the boss down.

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
- Music and the drone's laser: original, synthesized in code (`assets/source/audio_synth.py`, numpy) by the same AI coding agent.
- Fonts: Cinzel (The Cinzel Project Authors) and Barlow Semi Condensed (The Barlow Project Authors), SIL Open Font License 1.1, from Google Fonts; licence texts in `assets/fonts/`.
- Sound effects and boss voice: AI-generated with ElevenLabs (sound effects model and an original designed voice, no cloning; Starter plan with commercial license). Boss lines written for this game. Details: `docs/assets.md`.
- Decentraland SDK7 (`@dcl/sdk`).

## License

MIT, see `LICENSE`. Covers the code, models and music. ElevenLabs-generated audio is used under the ElevenLabs terms for the owner's plan.
