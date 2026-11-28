# Redesign brief: giant titan, climb its body, real audio (owner feedback 2026-11-26)

Owner playtest verdict on build db5fae5:
- The boss is too small. The fantasy is a giant boss that dwarfs the player (genre reference: the big-robot boss fights of PS2-era platformers). Do not copy any existing game's boss, names, art or lines.
- Phase 2 climbing is a parkour helix of floating slabs around the boss. It must be climbing **on the titan's body**, as the approved design already said (foot -> knee -> palm -> forearm -> shoulder -> back).
- The SFX and the UI text read as AI slop.
- The 3D models need more detail.
- Use ElevenLabs (newest models) for SFX and for a boss voice that fits the model, delivering original Thanos-like lines.

Game rules, phases, HP, hearts, pylons, vents and the 5-minute loop stay as they are. This brief changes scale, the climb route, art detail, audio and copy.

## 1. Scale
- Standing titan about 2x today's size: back deck ~17-18 m, head top ~24 m (scene height cap for 3x3 parcels is ~66 m). Seated phase-1 titan ~14-16 m tall, chest core 8-10 m up and clickable from the front half of the arena.
- Arena stays 3x3 parcels. Pylon ring radius may grow if the bigger footprint crowds the pylons; keep pylons >= 4 m clear of the body.
- Spawn view must read "that thing is huge": the gate frames the seated titan, which fills most of the frame.

## 2. Climb on the body (phase 2)
After the transform the titan does not stand straight up. It rises to **one knee, one hand planted palm-down on the floor** in front of it. That pose is the climb:
1. Fingers / back of the planted hand at floor level = safe start (replaces the foot safe ring; floor stays electrified everywhere else).
2. Up the forearm armor (sloped plates with ridges as steps) to the elbow.
3. Elbow -> upper arm plates -> shoulder pad (flat top) = shoulder checkpoint.
4. Shoulder pad -> back deck: 2 vents with steam on the back (same vent rules).
5. The other arm does the periodic sweep across the back deck (same telegraph + sweep rules).
6. Head core on the face/top of the head, reachable and clickable from the shoulder pad or the front edge of the back deck.
Optional second route via the bent knee/thigh only if time allows.

Walkability rules (check in the Explorer, not only by eye):
- Every walk surface has a collider that matches the visible mesh: use invisible `*_collider` meshes in the GLB (GltfContainer `invisibleMeshesCollisionMask` = physics) or SDK primitive colliders placed on the surfaces. No floating slabs that are not part of the body.
- Slopes <= 30 degrees, or steps <= 0.5 m high with >= 1 m treads. Gaps <= 1.5 m. Ledges wide enough to land (>= 1.2 m).
- Target climb time 45-75 s for a fresh player, without deaths.
- Logic constants (`src/logic/constants.ts`: safe start, checkpoints, vent plates, steam zones, arm zone, shoulder zone, head core) follow the new body; tests updated, checkpoint never inside a hazard zone (existing test pattern).

## 3. Model detail
- Same titan character, rebuilt at the new scale with real detail: panel lines, bevelled armor plates, rivets/bolts, vents, cables, glowing seams (emissive accents in the design-system cyan / hot red), wear on edges. Plates on the climb route double as visible handholds/steps.
- Budget: whole boss < 40,000 triangles (scene total < 90k), no Draco, textures only if they earn it (power of two, <= 1024 px). Pivots at shoulders/hips/knees/elbows so the scene can tween seated -> kneeling.
- Arena pieces get a matching detail pass if time allows (lower priority than the boss).

## 4. Audio (ElevenLabs)
- Key: read `ELEVENLABS_API_KEY` from `%USERPROFILE%\.elevenlabs\key.env` (outside the repo). Never copy the key into the repo, specs, prompts, logs or commit messages. Scripts read the file at run time; `.env`-style files stay out of git and out of the deploy.
- First query the API for the newest models (`GET /v1/models`, and the sound-generation / voice-design docs) and use the newest sound-effects model and the newest expressive TTS model. Record model ids in `docs/assets.md`.
- SFX: regenerate every cue (hit, charge, shield break, steam + steam telegraph, rumble, arm telegraph/sweep, vent break, victory) and add footsteps-on-metal only if cheap. Pick takes by listening (earshot skill), trim, loudness-match, export .ogg/.mp3 small.
- Boss voice: design an **original** voice that fits a colossal machine (very deep, slow, resonant, slight metallic grain). Do not clone or imitate a real actor.
- Boss lines: 8-12 **original** lines in a calm, fatalistic, philosophical villain tone (the boss believes its purpose is inevitable and mercy is pointless). Do not reuse or paraphrase lines from Marvel/Thanos or any film. Triggers: intro, first shield break, boss hit, transform, player death (2-3 variants), player reaches shoulder, final blow phase, defeat. Short (<= 4 s each), subtitled on the HUD.
- Credits/license in `docs/assets.md`: ElevenLabs plan and its commercial-use terms (flag to the owner if the plan is free tier).

## 5. Copy (de-slop)
- Rewrite every player-facing string: boss name/title card, objective lines, flashes (shield down, shielded, checkpoint), controls card, victory screen, subtitles. Short, concrete, in-world voice. No generic "strike the core!" phrasing, no exclamation spam, no em dashes. Use the antislop copywriting rules if available.
- The boss needs a real name instead of "TITAN". Propose 3 options to the owner, keep the current one until the owner picks.

## Lanes (proposal)
- Asset worker (Blender, `assets/models/**`, `assets/source/**`, `docs/assets.md`): sections 1-3 model work.
- Audio worker (`assets/audio/**`, `docs/assets.md`, scripts outside the deploy): section 4.
- Coordinator: section 5, then integrate models + colliders + constants + voice/subtitles in the scene, tests, build. The desktop session replays it in the Explorer.

## Cut rule
If the rebuilt kneeling titan is not walkable end to end in the Explorer by **2026-11-28 06:00 +0700**, fall back: current model scaled up, climb route built from body-shaped collider plates attached to the body (no floating slabs), and keep the new audio and copy.

## Evidence for done
`npm test` + `npm run build` pass; triangle counts per GLB in `docs/assets.md`; one Explorer run by the desktop session from spawn to victory on the new climb; owner listens to the audio and approves the name and copy.
