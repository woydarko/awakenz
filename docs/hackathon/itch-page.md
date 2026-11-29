# itch.io submission page draft (Game Over 2026)

Draft for the owner to paste into the itch.io jam submission. Wallet addresses go only in the jam's **non-public** field, filled in by the owner; they are not in this file or anywhere in the repo.

## Title
Awakenz

## Short description (tagline)
Fight a waking machine titan on the ground, break its shield with your drone, then climb its body and destroy its core while it tries to shake you off.

Alternatives: "The boss is the level. Charge pylons and dodge falling scrap to break AUGUR's shield, then scale the titan's arm and back to strike the core in its head." / "Wake AUGUR, a titan built to wait. Out-dodge its shockwaves and falling scrap on the arena floor, then climb its body as it fights back, all the way to its heart."

## Description
AUGUR, the Engine That Waits, has been sitting in its foundry arena for a long time. Walk through the gate and it wakes.

**Phase 1.** Three pylons stand around the arena. Hold E next to one until it crackles amber; charge all three and AUGUR's shield drops. Then Spark, your drone, has a few seconds to put six bolts into the chest core. AUGUR fights back with a shockwave and an energy wall you must run through the gap of, a slam of falling scrap and a rain of debris. Every time the shield comes back it smashes the pylons, and new ones rise somewhere else.

**Phase 2.** At half health AUGUR rises and plants a hand. Run to the beacon before the floor goes live. Its arm is the only way up: time the steam jets, dodge the slapping hand, and on its back break two vents between steam bursts while a red-hot blade sweeps the deck.

**Last stand.** The head core opens and seals. Shoot it while it is open, and keep moving: the free hand comes down wherever you stand.

**Overload.** The core tears free and a ring of platforms rises around it. It locks onto the platform under you and lances it out of the sky, so you never stop jumping. Charge three glowing relays and their beams converge on the core until it detonates.

The boss is the battlefield: first you fight it, then you climb it. Three hearts, checkpoints, and the boss keeps the damage you did.

## How to play
- World: **rgl14.dcl.eth**
- Open: `decentraland://?realm=rgl14.dcl.eth` (Decentraland Explorer installed), or type `/goto rgl14.dcl.eth` in the in-world chat.

## Controls
- WASD move, Shift run, Space jump
- Hold E to charge pylons and break vents (a key prompt shows when you can)
- Click: Spark, your drone, fires at the reticle. If the camera cannot aim high enough, face the open core and fire; Spark aims for it.

## Creator
Darko (solo)

## Source code
https://github.com/woydarko/awakenz (MIT license, public).

## Credits and third-party
- Built with the Decentraland SDK7 (`@dcl/sdk`).
- Sound effects and the boss voice: generated with ElevenLabs (sound-effects model and an original designed voice, no cloning), used under the ElevenLabs Starter plan commercial license. Boss lines written for this game.
- Music and the drone's laser: original, synthesized in code for this game.
- Fonts: Cinzel and Barlow Semi Condensed, SIL Open Font License 1.1 (Google Fonts); licences in `assets/fonts/`.
- 3D models: original, built procedurally in Blender by Python scripts in the repo. No third-party asset packs.
- Code, models and audio were made with AI coding assistance (Claude, Anthropic). Details in the repo README and `docs/assets.md`.

## Before submitting (owner checklist)
- [ ] Deploy done to rgl14.dcl.eth before 2026-11-30 23:59 UTC; World opens from a clean client.
- [x] Repo public (woydarko/awakenz); README and LICENSE visible logged out.
- [ ] Wallet address(es) in the non-public field only.
- [ ] Listened to all audio once.
- [ ] Cover image: `images/cover.png` (630x500, itch cover size). Screenshots/banner: `images/keyart.png` (1920x1080). World thumbnail: `images/scene-thumbnail.png` (1920x1080, 16:9 as Creator Hub asks). All from `assets/source/keyart.py`. Trailer if time allows.
- [x] One full playthrough from the gate to victory under 5 minutes (owner playtest, 2026-11-28; exact time not recorded).
