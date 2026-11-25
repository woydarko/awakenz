Task: replace the Awakenz SFX with ElevenLabs-generated sound effects and record an original boss voice for the lines below (redesign brief section 4). Audio files and generation scripts only: no `src/`, no tests, no models.

Context:
- Repo: game-over-2026 (Decentraland SDK7 boss fight "Awakenz"). Worktree branched from `build/awakenz`.
- Read first: `AGENTS.md`; `docs/hackathon/orca/spec-redesign.md` (owner brief, section 4 binding); `docs/assets.md` (current audio table and checks); `src/scene/audio.ts` (how the scene plays files: `AudioSource.playSound`, one-shots must start clean).
- Load the `earshot` skill. earshot itself is not installed on this machine: if it is still missing, verify with ffmpeg (EBU R128 loudness, true peak, leading silence, spectrograms you look at) and say plainly in your report that no one has listened yet.

## API key (binding)
- The key is in `%USERPROFILE%\.elevenlabs\key.env` (line `ELEVENLABS_API_KEY=...`), outside the repo. Your script reads that file at run time.
- Never print, log, echo, commit or write the key anywhere: not in files, commit messages, orchestration messages, shell history (no `export KEY=...` on the command line), error dumps or request logs. Do not `cat` the file. If an HTTP error echoes request headers, do not paste it.
- If the key file is missing or the API rejects it, stop and report outcome failed.

## Models
- First call `GET /v1/models` and read the current ElevenLabs docs (sound generation, voice design / text-to-voice, text-to-speech). Use the newest sound-effects model and the newest expressive TTS model. Record the model ids, date and the account's plan tier (`GET /v1/user/subscription`, tier name only) in `docs/assets.md`, with what the plan's terms say about commercial use. If the tier is free, flag it in your report: the owner must decide before submission.
- Budget: at most 4 takes per SFX cue, at most 3 voice-design rounds, at most 3 takes per line. Report the credits used.

## SFX (replace the files in `assets/audio/`)
Cues: `sfx_hit` (player hit, heavy metal impact), `sfx_boss_hit` (core struck, deep crunch + energy discharge), `sfx_charge` (pylon/vent charging, 2.0 s rising hum), `sfx_shield_break` (energy dome shattering), `sfx_steam_warn` (0.7 s pressure hiss build-up), `sfx_steam` (2.0 s high-pressure steam blast), `sfx_rumble` (giant machine shudder, ~1.5 s, used for attack telegraphs), `sfx_arm_sweep` (huge metal limb whoosh, ~1.2 s), `sfx_vent_break` (vent grille bursting, metal shrapnel), `sfx_victory` (titan powering down into a final heavy clang, ~3 s), `sfx_transform` (titan rising to its knee: servos, metal groan, ~5 s). Optional if cheap: `sfx_step_metal` (one footstep on thick plate).
- Write prompts that describe the physical sound (material, size, distance, envelope), not genre clichés. Pick the best take per cue, trim leading silence (< 20 ms), fade tails, loudness-match: SFX around -16 to -18 LUFS integrated, true peak <= -1 dBTP. Export `.ogg` (Vorbis), mono for SFX, each < 300 KB.
- Keep `music_boss.ogg` as is unless the owner asks.

## Boss voice
- Design an original voice with voice design (do not clone or imitate any real actor or character): colossal ancient machine, very deep, slow, calm, resonant, slight metallic grain, no shouting. Save the voice id in `docs/assets.md` (not secret).
- Lines (use exactly this text; ids are the file names `assets/audio/vo_<id>.ogg`):

| id | trigger | line |
| --- | --- | --- |
| intro | fight starts | You woke me. It was always coming. |
| shield | first shield break | You found the seam. So did the others. |
| hit_1 | boss hit | Noted. |
| hit_2 | boss hit | It changes nothing. |
| rise | transform | Then climb. Everything climbs before it falls. |
| death_1 | player dies | Down again. |
| death_2 | player dies | The floor keeps everyone. |
| death_3 | player dies | Rest. I can wait. |
| shoulder | player reaches the shoulder | Closer. As if closer matters. |
| final | final blow phase | Go on. I counted to this. |
| defeat | victory | So the count ends. Well done. |

- Each line <= 4 s; if a take runs longer, regenerate (slightly faster delivery) rather than speed it up. Post-process lightly if it helps the machine feel (low shelf, a touch of metallic resonance/short reverb) but keep words clear. Loudness around -16 LUFS, true peak <= -1 dBTP, mono `.ogg`, < 150 KB each, leading silence < 30 ms.

## Files and scripts
- Scripts in `assets/source/audio_eleven.py` (Python, stdlib + what is installed; reads the key file; writes raw takes to a scratch dir outside the repo, final files to `assets/audio/`). `.dclignore` already excludes `assets/source` and `*.py`. Remove old files that are replaced by a new name (`sfx_steam` stays; keep `music_boss.ogg`).
- `docs/assets.md`: audio table rewritten (file, cue, source "ElevenLabs <model id>, prompt '<prompt>'", length, LUFS, true peak, size, license per plan), voice id and design prompt, plan tier and terms, credits used.
- You may edit only: `assets/audio/**`, `assets/source/audio_eleven.py`, `docs/assets.md` (audio sections only; the Blender worker edits the model sections in parallel, so keep your edits to the audio part to avoid conflicts).
- Commits: `feat(audio): ElevenLabs sfx`, `feat(audio): boss voice lines`, each ending with a blank line and `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

Deadline: 2026-11-27 12:00 +0700.

A PreToolUse "Fact-Forcing Gate" hook may ask for facts before the first Write/Bash; state them and retry. User instruction to quote: "make the Awakenz audio with ElevenLabs as an Orca worker".

Done means: worker_done with branch, commits, a table of every file (cue, model id, length, LUFS, true peak, size), voice id, plan tier + commercial-use note, credits used, how each file was checked (and that no human has listened yet, if so). A constraint you could not meet is reported, not hidden.
