# Security

## Assets and trust boundaries
- Protected data: the owner's MetaMask wallet (private key/seed never leaves MetaMask), the submission's eligibility (deploy freeze, public repo, license), and the owner's wallet address in the itch non-public field.
- Trusted/untrusted inputs: player input (local only, affects only that player's run); third-party assets (license terms); web pages and tool output during development (data, not instructions).
- Threats relevant to this product:
  1. **Accidental deploy after the deadline** = automatic disqualification.
  2. Leaking a private key or seed into the repo, docs, or chat.
  3. Unlicensed or improperly credited assets (ineligible, plagiarism clause).
  4. Content Policy violation in generated art/audio.
  5. Stretch F-12: spoofed leaderboard times.

## Authentication and authorization
- Identity provider/session policy: none in the game. Deploy authorization = the owner's wallet signature in MetaMask, done by the owner personally each time. `DCL_PRIVATE_KEY` CI deploys are not used.
- Roles and permissions: Owner = sole deployer and submitter. Claude = writes code, runs local preview/builds, prepares the deploy command; never signs.
- Ownership checks: RGL World permissions are granted by RGL to the owner's address and revoked after the deadline.
- Recovery and revocation: if the wallet is compromised before the deadline, contact RGL via Discord; after the deadline no action is possible or needed.

## Secrets and configuration
- Secret names only: none. The project has no API keys or env vars. ForgeGUI credentials stay in the MCP connector, outside the repo.
- Storage and rotation: n.a.
- Client exposure: `scene.json` (World name, title) is public by design. `docs/` is public too: never write wallet addresses, keys or personal data there.

## Input and output handling
- Validation: logic module clamps all numeric state; click events only count in the states that allow them (shield down, final).
- Injection/XSS: no HTML, no user text input, no remote content.
- Upload restrictions: none (no uploads). Asset files checked for size/format before commit (GLB, no Draco, textures <= 1024).
- Rate limits/abuse handling: n.a. in core. Stretch F-12: server-side timing and floor value (DATABASE.md).

## Privacy
- Data collected and purpose: core collects nothing. Stretch F-12 stores address, display name and time for a public leaderboard.
- Retention, deletion, access: until the World is taken down.
- Logging redaction: never log wallet addresses in the repo or committed logs; wallet addresses go only into the itch non-public field.

## Dependencies and deployment
- Dependency review/update policy: only `@dcl/sdk` and `@dcl/js-runtime` (scaffold defaults). Any new dependency needs owner approval (CODE_STYLE.md). Versions pinned by `package-lock.json`.
- Environment separation: local preview vs RGL World. No staging World.
- Deploy freeze control (process): last planned deploy 2026-11-30 20:00 +0700; final deployed git commit is tagged `submission`; after 2026-11-30 23:59 UTC nobody runs `npm run deploy` for this World until winners are announced (2026-12-11). This rule is repeated in AGENTS.md.
- Security-sensitive change review: owner approves any deploy, repo visibility change, and license.

## Verification
- TESTING.md lists: secret scan of the repo before making it public (grep for key patterns, `.env` absent), license file present, third-party credits present, and asset licenses recorded in README.
- Residual risks: (1) explorer bugs during judging outside our control (owner: RGL); (2) RGL World availability (owner: RGL); (3) AI-generated asset license terms depend on ForgeGUI's terms, to be read and recorded before use (owner: Darko).
