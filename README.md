# Awakenz

![Awakenz key art: AUGUR, a machine titan, wakes in its storm-lit foundry arena](images/keyart.png)

**Fight a waking machine titan on the ground, break its shield with your drone, then climb its body and destroy its core while it tries to shake you off.**

Awakenz is a single, hand-built boss fight for [Decentraland](https://decentraland.org), made for the **Game Over 2026: The Final Boss Fight** jam. You face AUGUR, the Engine That Waits: first as an enemy across the arena floor, then as the level itself, as you climb its arm and back to reach the core in its head.

| | |
|---|---|
| **Play** | World **`rgl14.dcl.eth`**: open `decentraland://?realm=rgl14.dcl.eth` with the [Decentraland Explorer](https://decentraland.org/download) installed, or type `/goto rgl14.dcl.eth` in the in-world chat |
| **Length** | One fight, start to victory in under 5 minutes |
| **Players** | Single player, no host needed |
| **Built with** | Decentraland SDK7 (TypeScript, ECS), procedural Blender models, code-made music |
| **License** | MIT |

---

## Contents

- [The idea](#the-idea)
- [How to play](#how-to-play)
- [Controls](#controls)
- [AUGUR's attacks](#augurs-attacks)
- [Design notes](#design-notes)
- [How it is built](#how-it-is-built)
- [Run it locally](#run-it-locally)
- [Credits](#credits)
- [License](#license)

---

## The idea

Most boss fights keep the boss on one side and the player on the other. In Awakenz **the boss is the battlefield**: the same titan you fight from the floor becomes the climb you have to survive. The fight turns from reading attacks on open ground into platforming across a body that is still trying to kill you.

## How to play

Walk through the gate and AUGUR wakes. The fight has three parts.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/01-intro.jpg" alt="AUGUR's name card as the boss wakes"></td>
<td width="50%"><img src="docs/screenshots/04-charged-pylon.jpg" alt="A charged pylon glowing amber with arcs crawling over it"></td>
</tr>
<tr>
<td><b>The boss wakes.</b> AUGUR's name card plays as you enter. A controls card waits at the spawn.</td>
<td><b>Charge the pylons.</b> Stand inside a pylon's cyan ring and hold <b>E</b>. A charged pylon turns amber and crackles.</td>
</tr>
</table>

### 1. Phase 1: the floor

- Three pylons stand around the arena. Charge all three and AUGUR's shield drops for 9 seconds.
- An amber triangle marks the chest core. Put **6 bolts** into it with **Spark**, your drone, to take a segment of its health.
- When the shield comes back, AUGUR smashes the pylons with falling scrap and **new ones rise somewhere else**, so every shield window is a new route.
- AUGUR attacks the whole time (see [attacks](#augurs-attacks)).

<table>
<tr>
<td width="50%"><img src="docs/screenshots/05-shield-down.jpg" alt="Shield down: the amber triangle marks the chest core"></td>
<td width="50%"><img src="docs/screenshots/06-spark-impact.jpg" alt="Spark's bolt hitting a target with a ring and sparks"></td>
</tr>
<tr>
<td><b>Shield down.</b> The boss card counts the bolts landed; the triangle shows where to aim.</td>
<td><b>Spark fires.</b> A white-hot bolt, a tracer, and an impact ring and sparks on every hit.</td>
</tr>
</table>

### 2. Phase 2: the climb

- At half health AUGUR rises and plants a hand on the floor. The floor is about to go live: a **cyan beacon** shows the hand, and a countdown shows how long you have to reach it.
- Climb the arm. Steam jets and a slapping hand guard it; each one is warned in red before it fires.
- On AUGUR's back, hold **E** on both vent plates between steam bursts to break them. A **red-hot blade** sweeps the deck: the red deck marking and the cyan safe spot on the shoulder pad tell you when and where to go.

### 3. Last stand

- The head core is exposed but **opens and seals in a cycle**. Bolts on the sealed core glance off. It needs **6 bolts**.
- AUGUR's free hand smashes wherever you stand: a red circle closes on you, then a block of scrap lands on it. Keep moving between shots.

### 4. Overload

- The core tears free and hangs over AUGUR's head. **Eight platforms rise in a ring** around it.
- The core **locks onto the platform you stand on**: a red line and a closing ring, then a white-hot lance blows the platform out from under you. Keep jumping.
- One platform carries a **glowing cyan relay**. Stand on it until its ring closes and it beams the core. Three relays: the third fires all three beams at once and the core detonates.
- AUGUR collapses. The victory card shows your clear time and deaths.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/07-climb-telegraphs.jpg" alt="The back deck marked red before the arm sweep, the cyan safe spot and steam columns"></td>
<td width="50%"><img src="docs/screenshots/08-last-stand-smash.jpg" alt="A red-hot scrap block landing on the back deck during the last stand"></td>
</tr>
<tr>
<td><b>The climb.</b> Red marks where the next hazard hits; cyan marks safety.</td>
<td><b>Last stand.</b> The smash lands where you stood a second ago.</td>
</tr>
</table>

### Failing and retrying

You have **3 hearts**. A hit costs one and gives a moment of safety. At 0 you respawn at the last checkpoint (the arena gate, the titan's hand, its shoulder) with full hearts, and **AUGUR keeps the damage you did**. Dying twice in a phase slows its attacks by a quarter for the rest of that phase.

## Controls

| Input | Action |
|---|---|
| **W A S D** | Move |
| **Shift** | Run |
| **Space** | Jump (clears the low shockwave) |
| **Hold E** | Charge a pylon, break a vent (a key prompt appears when you can) |
| **Click** | Spark fires at the reticle |

The Explorer limits how far the camera can look up, and the drone view barely tilts at all. When a core is open, **face it and fire**: Spark aims for it even if the reticle cannot reach.

## AUGUR's attacks

Every attack is telegraphed, and every hit comes from something you can see.

| Attack | Phase | Warning | How to avoid it |
|---|---|---|---|
| **Shockwave and energy wall** | 1 | AUGUR raises its fist; a cyan wedge appears on the floor | Jump the low wave, then run into the cyan gap before the 3 m wall reaches you |
| **Slam** | 1 | Red circle under you, red warning text | Step off the circle before the scrap block lands |
| **Debris rain** | 1 | Five red circles around you | Find the space between them |
| **Steam jets** | 2 | Red column on the arm | Wait for the burst to end, then pass |
| **Slap** | 2 | A red circle on the ramp shrinks to the impact | Be off it when it closes |
| **Steam vents** | 2 | Vent plates turn red | Step off the plate during the burst |
| **Arm sweep** | 2, final | The back deck turns red, a cyan safe spot lights up | Get to the safe spot, or stay out of the blade's path |
| **Smash** | Final | A red circle closes on your position | Keep moving between shots |
| **Core lance** | Overload | A red line from the core and a red ring closing on your platform | Jump to another platform before the ring closes |

<table>
<tr>
<td width="50%"><img src="docs/screenshots/02-shockwave-wall.jpg" alt="The shockwave and energy wall expanding, with a cyan gap"></td>
<td width="50%"><img src="docs/screenshots/03-debris-rain.jpg" alt="Five red circles of debris rain around the player"></td>
</tr>
<tr>
<td><b>Shockwave.</b> The wall has one gap, a quarter turn away from where you stand.</td>
<td><b>Debris rain.</b> One circle is always under you.</td>
</tr>
</table>

## Design notes

- **Readable boss.** AUGUR towers over the arena with a lit visor and a single glowing core. A name card introduces it, and a boss card at the top of the screen tracks its health, its phase and how many bolts the open core has taken.
- **A phase change that changes the rules.** Phase 1 is about positioning on open ground; phase 2 turns the boss into the level and the floor into the hazard.
- **Fair difficulty.** Red always means danger, cyan always means safe or interactive, amber means "powered" or "shoot here". Checkpoints sit between the hard parts, the boss never heals, and the assist slows it after repeated deaths.
- **Presentation.** A 30 m arena inside a 7x7-parcel engine yard with wrecks of earlier titans, a storm-lit foundry sky, a 150 BPM soundtrack, an original boss voice, and HUD typography in Cinzel (the boss) and Barlow Semi Condensed (everything else).

## How it is built

Awakenz is a Decentraland SDK7 scene written in TypeScript.

```
src/
  logic/      Fight rules as pure TypeScript: phases, pylons, attacks, climb hazards,
              the last stand, aim assist. No @dcl imports, unit tested with node --test.
  systems/    The per-frame bridge: reads the player and input, steps the rules,
              turns rule events into animation, effects, sound and HUD state.
  scene/      Arena, boss rig and animation, effects, the Spark drone, audio.
  ui.tsx      The HUD (React-ECS): boss card, player card, prompts, cards.
assets/
  models/     GLB models (titan, arena, yard, drone)
  source/     The Python that builds them in Blender, the music and laser synth,
              and the key-art script
  audio/      Music, effects and boss voice
  fonts/      Cinzel and Barlow Semi Condensed (OFL)
tests/        Rule tests (99)
docs/         Product, architecture, design system, testing and asset notes
```

- **Rules apart from rendering.** Every rule lives in `src/logic/` and is checked by tests, including a full run from the gate to victory. The scene only draws what the rules decide, so the arm-sweep blade you see is exactly the one that hits.
- **Procedural art.** The titan, arena, yard and drone are built by Python scripts in Blender (`assets/source/`), so every model can be regenerated and tuned in code.
- **Performance.** Measured in the Explorer: 361 entities, about 110,000 triangles (the limit for 49 parcels is 490,000), 2 textures, around 30 fps.

Further reading: [`docs/PRD.md`](docs/PRD.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md), [`docs/TESTING.md`](docs/TESTING.md), [`docs/assets.md`](docs/assets.md).

## Run it locally

Requires Node.js 20 or newer and the Decentraland Explorer.

```bash
npm install
npm test          # the fight rules (node --test)
npm run build     # type check and bundle
npm run start     # local preview in the Explorer
```

The submitted version is tagged [`submission`](https://github.com/woydarko/awakenz/tree/submission).

## Credits

- **Design, direction and playtesting:** Darko.
- **Code:** written with AI coding assistance (Claude, Anthropic, via Claude Code).
- **3D models:** original, built procedurally in Blender by Python (`bpy`) scripts in `assets/source/`, written and run by an AI coding agent (Claude). No AI 3D-generation models and no third-party asset packs. Details and triangle counts: [`docs/assets.md`](docs/assets.md).
- **Music and the drone's laser:** original, synthesized in code (`assets/source/audio_synth.py`) by the same AI coding agent.
- **Sound effects and boss voice:** generated with ElevenLabs (sound-effects model and an original designed voice, no cloning), used under the ElevenLabs Starter plan commercial license. Boss lines written for this game.
- **Fonts:** Cinzel (The Cinzel Project Authors) and Barlow Semi Condensed (The Barlow Project Authors), SIL Open Font License 1.1, from Google Fonts. Licence texts in `assets/fonts/`.
- **Engine:** Decentraland SDK7 (`@dcl/sdk`).

## License

MIT, see [`LICENSE`](LICENSE). It covers the code, models and music. The ElevenLabs-generated audio is used under the ElevenLabs terms for the owner's plan, and the fonts under the SIL Open Font License.
