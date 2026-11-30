# Core damage, no head-core shooting, climactic relays

Date: 2026-11-30 (owner request, approved the same day). Time box: built and checked by 21:00 UTC; deploy freeze at 23:59 UTC.

## Intent

The cores should die on screen. The fight should go straight from the climb into the overload. The relay shots should be the most satisfying moment of the game ("keren mentok"), in both sight and sound.

## Changes

1. **Chest core death (`TransformStarted`).**
   - An explosion at the chest core: flash sphere, particle burst, dust, new `explosion` sfx.
   - The core goes dark (charcoal with a dim red glow).
   - Smoke with embers keeps rising from it (a new emitter that follows the core), and short yellow electric bolts crawl over it, the same style as the pylon arcs. Both last until the collapse.
2. **No head-core shooting.**
   - When the second vent breaks in phase 2, the fight goes straight to `overload`; the `final` phase is no longer reached.
   - The scene plays a back-deck explosion first. The floating core, socket cap and banner fire at the same moment. The platforms rise 1.2 s later.
   - The logic grace before the first lance grows to cover that delay.
3. **Head core death (`CoreDetonated`).**
   - The core is no longer hidden. It goes dark with smoke, embers and bolts (the aura emitter is reconfigured for this) and falls with the body in the collapse.
4. **Platforms farther out.**
   - The ring radius goes from 10.5 to 14 m. There are 12 platforms, each turned to face the ring (yaw = index × 30°), with gaps of about 1.75 m.
   - A fixed dock (4 × 3.3 m, top y 17) bridges the back-deck railing to platform 0. It rises with the ring, is never lanced, and drops at the detonation.
5. **Relay charging.**
   - While the player stands on the lit relay, cyan sparks rise from it, with a rate that ramps up with the charge.
   - The column and ring brighten.
   - A rising `charge_up` sfx plays when the charge starts.
   - In `overload`, the first jet emitter is moved and reconfigured for this, since the jets are idle then.
6. **Relay fire.**
   - A thick cyan beam with a white inner core.
   - A particle burst and a flash at the core, and the titan staggers.
   - A new `beam_fire` sfx: sub thump, bright zap and crackle tail.
   - The third shot also plays `explosion` at the detonation.
7. **Audio.** Three new sfx (`explosion`, `charge_up`, `beam_fire`), synthesized in `assets/source/audio_synth.py`, the same way as the existing SFX. No accounts and no API keys.

## Constraints

- Particles: 9 emitters, sum of `maxParticles` at most 1000. On mobile this gives a soft warning, not a load failure.
- Logic stays pure and tested.
- The full run must stay under 5 minutes. Dropping the head-core phase saves about 20–30 s.

## Approaches considered

- **Audio.** ElevenLabs was considered: it needs the owner's account and session, which is slower. The procedural synth was picked.
- **Electric sparks.** A dedicated particle emitter was considered: lightning does not read well as point sprites, and it would cost another emitter. Crawling primitive bolts (already used on the pylons) were picked.

## Calls I made

- `stepFinal` stays in the code but is unreachable. Removing it means rewriting the final-phase tests, and there is no time before the freeze. It can be deleted after the jam.
- Fired relays and the lance rules are unchanged.
