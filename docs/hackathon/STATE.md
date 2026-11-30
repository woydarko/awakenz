# Hackathon State

Single source of truth for `/hackaton`. Update at every phase change and checkpoint. Read this first when resuming a session.

## Event
- Name: Game Over 2026: The Final Boss Fight (itch.io, host DCL Regenesis Labs)
- Lead (sole editor of this file in team mode): Darko (solo)
- Tracks / prizes targeted: Top 10 overall; goal is **1st place** ($2,000 in MANA). Single track, no sponsor bounties.
- Deadline: 2026-11-30 23:59 UTC = **2026-12-01 06:59 +0700**
- Internal submit target: 2026-11-30 22:00 +0700 (approved)
- Submission format: itch.io jam submission page + game deployed to a Decentraland World + public GitHub repo. No downloadable build, no video required (trailer recommended).

## Judging criteria
Jury, itch.io, 1-5 stars, 7 criteria, equal weight. Tie-breaker order: Boss Mechanics, then Gameplay & Controls, then Boss Design.

| Criterion | Weight (if known) | Feature / evidence that covers it |
| --- | --- | --- |
| Boss Design | 1/7 | F-03 boss intro card, F-10 boss model + standing transform |
| Boss Mechanics (tie-break 1) | 1/7 | F-04 pylons + shield, F-05 attacks, F-07 phase change, F-08 climb + vents |
| Gameplay & Controls (tie-break 2) | 1/7 | F-01 onboarding, F-02 HUD, F-06 hearts + checkpoints, F-11 assist |
| Challenge & Victory | 1/7 | F-09 final blow + victory screen, F-11 assist keeps it under 5 min |
| Creativity & Originality | 1/7 | Arena flips from ground fight to climbing the boss (F-07, F-08) |
| World Design & Presentation | 1/7 | F-10 arena, audio, scale of a World |
| Technical Quality | 1/7 | Limits budget, TESTING.md matrix, Phase 5 clean-client runs |

## Hackathon rules (binding points from the official rules page)
- Rules page: https://confirmed-copper-f3a.notion.site/Game-Over-2026-Terms-Conditions-41b5f96e0b7080fca4c4cf05d29b8ac3 (effective 2026-11-16) and https://itch.io/jam/game-over-2026. Full summary in `~/.claude/skills/game-over-2026/SKILL.md`.
- Code origin: experience must be new, built Nov 24-30 2026. Reusing code, assets, templates, frameworks and AI tools is allowed with rights. Previously published experience with minor changes is not eligible. RGL may ask for evidence (keep git history).
- AI tools / models allowed and disclosure required: allowed. No disclosure rule; third-party and AI-generated content only where its license permits. We disclose anyway in README credits.
- Team size, tracks per project, eligibility: solo. One competing submission per person and per wallet. Legal age, crypto legally allowed. Not an RGL/Foundation contributor or judge.
- License / open-source requirement, IP ownership: public GitHub repo with clearly identified open-source license (MIT, approved), public from deadline through judging; submitted commit must stay identifiable. Creator keeps IP; RGL + Foundation get non-exclusive promo license.
- Required or forbidden APIs / SDKs: must run in Decentraland, deployed to one World (RGL World chosen). SDK7. Must follow Decentraland Terms of Use and Content Policy.
- Submission language and limits: itch page must have title, description, World name/link, controls, creator names, wallet addresses (non-public field), repo link, third-party credits. Gameplay loop completable in 5 minutes incl. onboarding and ending; no grinding; no dependence on a live host.
- **Deploy freeze:** any deploy/undeploy/redeploy to the Submission World after the deadline and before winners (2026-12-11) = automatic disqualification.

## Environment readiness
- check-env.sh run at: 2026-11-24 12:58 +0700 - missing: bun, solana, anchor (not needed). Node v26.13.1, npm 11.20.0, git, gh (logged in as woydarko), Python, Docker OK.
- Installed apps found: Decentraland Creator Hub, Decentraland Launcher, Blender 4.4 and 5.1, BlenderMCP.
- Accounts, keys (names only), hosting, repo access: MetaMask wallet (user holds it; signs deploys). RGL World request: chosen, submission status Unresolved. GitHub: woydarko. No API keys in the project.
- Web3: n.a. (no contracts, no testnet). Wallet is only used to sign the Decentraland World deploy.
- AI: n.a. in the game. ForgeGUI: not used (owner decision 2026-11-24); models built in Blender, audio from earshot forge + CC0 packs.

## Phase cursor and clock
Current phase: 6 submit (deployed to rgl14.dcl.eth from Creator Hub 2026-11-28 and checked by the owner; repo tagged `submission`)
Last updated: 2026-12-01 +0700
2026-11-30: overload finale (platform ring, core lance, 3 relays, detonation), particle VFX and socket-cap fix on main after the 11-28 deploy. Checked in the local Explorer; 113 tests pass. Pending (owner): timed full run under 5 min, redeploy to rgl14.dcl.eth from Creator Hub before 2026-11-30 23:59 UTC, move the `submission` tag to the deployed commit.

Budget base: 2026-11-24 13:00 -> internal target 2026-11-30 22:00 +0700 = 153 h wall clock. Split 15 / 55 / 10 / 20.

| Phase | Status | Budget | Planned start -> end | Actual end | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 Intake | Done | 0.5 h | 11-24 12:58 -> 11-24 13:30 | 11-24 13:10 | Folder Documents\game-over-2026 |
| 2 Design + docs | Done | 17 h | 11-24 13:30 -> 11-25 06:00 | 11-24 13:20 | Design doc + 8 docs written; builder check done |
| 3 Plan | Done | 6 h | 11-25 06:00 -> 11-25 12:00 | 11-24 13:40 | Owner approved; execution via Orca coordinator |
| 4 Build | Done | 84 h | 11-25 12:00 -> 11-29 00:00 | 11-28 | Polish pass 11-28: attacks, pylons, final, HUD, music, aim assist (see TESTING results) |
| 5 Verify | Done | 15 h | 11-29 00:00 -> 11-29 15:00 | | Agent Explorer checks done 11-28; owner playthrough under 5 min done 11-28; deployed-World check pending |
| 6 Demo and submit | Not started | 31 h | 11-29 15:00 -> 11-30 22:00 | | Real deadline 12-01 06:59 +0700 |

Over-budget warnings sent: none

## Idea filter result
Adapted for a game jam (product criteria like "hair on fire" map to the jam brief).
- One-sentence pitch: A sleeping machine titan wakes up mid-fight; you break its shield from the ground, then climb its body to destroy it, all in under 5 minutes.
- Measurable impact claim: fresh player finishes in 3-4 min (target), under 5 min hard (rule). Estimate until playtested.
- Existing APIs/tools combined: Decentraland SDK7 + Worlds, Blender procedural modeling (BlenderMCP), OpenDCL asset catalog.
- Visible output for judges: playable World; boss transform moment at 50% HP.
- Passed filter: Yes (not a wrapper; fits the clock with modular boss and no rig).

## Web3 (if applicable)
- Not applicable: no smart contracts, no testnet. Only wallet use is signing the World deploy (user does it).

## Scope
- Ship now (core): plan Tasks 1-14 (docs/superpowers/plans/2026-11-24-awakenz.md), covering PRD F-01..F-11.
- Stretch (auto-cut if behind): S1 leaderboard (F-12), S2 mobile polish (F-13), S3 trailer (F-14), S4 hard mode (F-15). Cut rule: if Task 8 not playable end to end by 11-27 06:00, drop all stretch and keep the primitive boss.
- Post-hackathon: co-op multiplayer boss, more phases.

## Hourly checkpoints (lead consolidates from `docs/hackathon/log/*.md`; solo: write here)
| Time | Time left | Core done / total | Cut decision |
| --- | --- | --- | --- |
| 11-24 13:10 | 6d 17h 49m | 0 / 11 | none |
| 11-24 20:30 | 6d 10h 28m | 1 / 14 (Task 1 done, 7eef3e7) | none; logic lane to Orca worker |
| 11-24 23:55 | 6d 7h 4m | 2 / 14 (Task 2 spikes done exc. mobile + audio playback; Tasks 3-7 on branch, in review) | none; moving platforms kept |
| 11-25 01:20 | 6d 5h 39m | 7 / 14 (Tasks 3-7 logic merged, 61 tests pass, build ok; Task 8 started; asset lane waiting on worker tab) | none; reviewer + asset Orca workers blocked by Bypass dialog, review done inline |
| 11-25 23:40 | 5d 7h 19m | 8 / 14 (Task 8 played in-world spawn->victory->Play Again; 5 playtest fixes in, 67 tests pass, build ok; asset worker running) | none; chest core stays front-only, shield window 9 s instead |
| 11-26 | ~5d | 10 / 14 (assets merged baefe48; Task 11/12 scene integration in, 67 tests pass, build ok; in-world replay pending) | none |
| 11-26 later | ~4d 20h | 12 / 14 (floor double-hit fixed 033d975; Task 10 HUD 2f4b12b; Task 14 README/LICENSE + secret scan clean, publish waits on owner; Task 9 + 13 blocked on RGL World name) | none |

## Decisions
- 2026-11-26 Submission World: **rgl14.dcl.eth** (RGL; owner has deployer + streamer permission).
- 2026-11-26 boss name: **AUGUR, the Engine That Waits** (owner; options were AUGUR / GRAVEN / ORRERY). Voice lines never say the name, so no re-record.
- 2026-11-26 audio: ElevenLabs Starter plan (commercial license), merged 618a4f6, wired d4961ed.

## Unresolved
- REDESIGN (owner, 2026-11-26, priority over remaining plan tasks): brief `docs/hackathon/orca/spec-redesign.md`. Lanes: Blender titan worker (`spec-titan.md`, worktree awakenz-titan, route walkable by 11-27 18:00), ElevenLabs audio worker (`spec-audio.md`, worktree awakenz-audio, by 11-27 12:00), coordinator copy + integration. **Cut rule: kneeling titan not walkable end to end in the Explorer by 2026-11-28 06:00 +0700 -> fall back to the current model scaled up with body-shaped collider plates, keep new audio and copy.** ElevenLabs key stays outside the repo (scripts read it at run time). - owner: Darko
- Task 14 step 3 (make repo public): needs owner OK. Secret scan 2026-11-26: no keys/mnemonics/addresses (hits are rule text only), no .env tracked. Note: asset branch commits 955634c..34723eb contain local paths with the Windows user name in assets/source/*.py (cleaned in e398af8, still in history); owner decides if that is fine before pushing public. - owner: Darko
- Task 13 (playtest on deployed World, fresh player): waits for the owner's deploy of rgl14.dcl.eth. - owner: Darko
- Task 9 (deploy): READY for the owner (2026-11-26). World name `rgl14.dcl.eth` set in scene.json (872bb76); owner has deployer + streamer permission. Build passes, 79 tests pass. Owner steps: (1) `npm run build`; (2) `npm run deploy -- --target-content https://worlds-content-server.decentraland.org` and sign in MetaMask; (3) open `decentraland://?realm=rgl14.dcl.eth` (or `/goto rgl14.dcl.eth` in chat) from a clean client, confirm the intro and phase 1 start. Freeze: no deploy after 2026-11-30 23:59 UTC. - owner: Darko
- RGL World request form submitted? World name assigned? - owner: Darko
- Hours per day available for playtest/sign/review - owner: Darko
