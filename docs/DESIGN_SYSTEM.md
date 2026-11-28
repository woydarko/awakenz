# Design System

Scope: the in-world 3D look of the arena/boss and the React-ECS HUD. There are no web pages. Approved by owner 2026-11-24.

## Design direction
- Brand attributes: **colossal** (scale sells the boss), **industrial** (dark metal, heavy machinery), **readable** (every threat telegraphed in color + sound).
- Supported devices: Decentraland desktop explorer (primary, 1920x1080 virtual HUD); mobile app (best effort, 1600x720 virtual).
- References (borrow, do not copy): classic 3D-platformer arena bosses (use the arena to expose a weak point); "climb the colossus" games (boss body as level geometry); sci-fi reactor visuals (glowing cores, energy beams). No assets, names or layouts from any existing game.

## UI tokens
| Token | Value | Usage |
| --- | --- | --- |
| color.background | `#0B0F14` at 80% alpha | HUD panels (boss bar, cards) |
| color.text | `#F2F5F7` | Primary HUD text |
| color.primary | `#22D3EE` (cyan) | Phase 1 accents, charge ring, shield, pylons |
| color.power | `#FFB300` (amber yellow), emissive <= 1 so it does not bloom to white | A charged pylon: core, crawling arcs, cap, its floor conduit. Uncharged pylons stay dim |
| color.danger | `#FF5A36` (red-orange) | Phase 2 accents, damage flash, telegraph circles, electrified floor |
| color.success | `#7CF29A` | Pylon charged, vent broken, VICTORY |
| color.error | `#FF5A36` + text label | Same as danger; always paired with text ("SHIELDED", "-1") |
| font.display | Cinzel (OFL, `assets/fonts/Cinzel-VF.ttf`), fallback serif | Boss name only: name card 144 px, boss bar 44 px, victory line |
| font.body | Barlow Semi Condensed Medium/Bold (OFL, `assets/fonts/`), fallback sans-serif | All other HUD text |
| space.unit | 8 px (virtual) | Margins/padding multiples of 8 |
| radius.control | 8 px | Panels and the Play Again button |

## Layout rules
- Virtual canvas 1920x1080 (`setUiRenderer(..., { virtualWidth: 1920, virtualHeight: 1080 })`); mobile 1600x720 is applied by the platform.
- Regions: top center = boss bar + phase + objective; top right = run timer; bottom center = hearts; center = charge ring / banners / cards; bottom right = small controls hint. **Top-left is off limits** (explorer minimap/chat; mobile joystick lower-left).
- Root `UiEntity` is full screen with **no** mouse handlers; only the Play Again button is interactive.
- Mobile: same layout; text sizes do not go below 24 px virtual.

## Components
States: default, active, success, danger, hidden. No hover/focus states except the button.
- Boss bar: 960x28 px, 4 segments with 4 px gaps; filled segments primary (phase 1) or danger (phase 2), empty segments 20% white; label above ("AUGUR · PHASE 1").
- Hearts: 3 icons 48 px (filled / empty); on hit the lost heart flashes danger for 300 ms.
- Objective text: 28 px under the boss bar, e.g. "Charge the pylons (2/3)", "Climb!", "Break the vents (1/2)", "STRIKE THE CORE".
- Charge ring: 120 px circle at screen center while holding E; fill = progress; success flash at 100%.
- Name card: centered panel, 72 px title "AUGUR", 32 px subtitle "the Engine That Waits", 3 s.
- Banner: 64 px bold one-word calls ("CLIMB!", "SHIELD DOWN!").
- Victory panel: 720x420, "VICTORY", time mm:ss, deaths, primary button "Play Again".
- Primary button (Play Again): 320x72, primary background, dark text, 8 px radius; pressed state darker 15%.
- Form field: not used (no text input).

## Accessibility
- Keyboard: game controls are the explorer's (WASD, Space, Shift, E, mouse). The HUD needs no keyboard navigation except the Play Again button, which is clickable.
- Contrast: text `#F2F5F7` on `#0B0F14` = above 15:1; primary/danger accents are never the only signal (text labels and sounds accompany them). Check with a contrast tool in Phase 5.
- Motion: no flashing faster than 3 times per second; damage flash 300 ms single pulse.

## Screen states
| HUD screen | Journey | States |
| --- | --- | --- |
| Pre-fight (spawn) | J1 | controls card full, objective "Enter the arena", no boss bar |
| Intro | J1 | name card only |
| Phase 1 | J1, J4 | boss bar cyan, hearts, objective with pylon count, charge ring when holding, "SHIELD DOWN!" banner, "Return to the arena" when outside |
| Transform | J1 | "CLIMB!" banner, boss bar turns danger |
| Phase 2 | J1, J2 | boss bar red, vent count, charge ring, checkpoint toast |
| Final | J1 | "STRIKE THE CORE" banner |
| Victory | J1, J3 | victory panel with Play Again |
| Respawn | J1, J2 | 1 s "Back at checkpoint" toast, hearts refilled |

## Approval
Design owner: Darko. Source of truth: this file + design doc `docs/superpowers/specs/2026-11-24-awakenz-design.md`.

---

# Hackathon UI addendum

## 1. Screen inventory
| Screen | PRD journey / feature | Purpose | Key components | States | Wireframe |
| --- | --- | --- | --- | --- | --- |
| Pre-fight | J1 / F-01 | Teach controls | Controls card, objective | full, collapsed | W1 |
| Fight HUD | J1, J2, J4 / F-02, F-04, F-08 | Show fight state | Boss bar, hearts, objective, timer, charge ring | phase 1, phase 2, outside arena | W2 |
| Name card | J1 / F-03 | Boss reveal | Card | shown 3 s | W3 |
| Banners/toasts | F-04, F-07, F-06 | Moment calls | Banner, toast | shown, hidden | W2 |
| Victory | J1, J3 / F-09 | Payoff + replay | Panel, button | shown | W4 |

## 2. Flow
Spawn (W1) -> gate -> Name card (W3) -> Fight HUD phase 1 (W2) -> "SHIELD DOWN!" -> core hit x2 -> "CLIMB!" -> Fight HUD phase 2 -> vents x2 -> "STRIKE THE CORE" -> Victory (W4) -> Play Again -> W1.
Failure branch: 0 hearts -> "Back at checkpoint" toast -> same phase HUD with full hearts.

## 3. Wireframes (ASCII, 1920x1080)
W1 Pre-fight
```
+--------------------------------------------------------------+
| [minimap/chat: explorer]         Enter the arena       00:00 |
|                                                              |
|                 +------------------------------+             |
|                 | Run  SHIFT   Jump  SPACE     |             |
|                 | Charge  hold E  Strike CLICK |             |
|                 +------------------------------+             |
|                                                              |
|                         ♥ ♥ ♥                                |
+--------------------------------------------------------------+
```
W2 Fight HUD
```
+--------------------------------------------------------------+
|                    AUGUR · PHASE 1                     02:14  |
|           [████ ████ ░░░░ ░░░░]                              |
|              Charge the pylons (2/3)                         |
|                                                              |
|                        ( 72% )   <- charge ring (holding E)  |
|                                                              |
|                         ♥ ♥ ♡                E charge · click|
+--------------------------------------------------------------+
```
W3 Name card
```
+--------------------------------------------------------------+
|                 +-------------------------+                  |
|                 |          AUGUR          |                  |
|                 |  the Engine That Waits  |                  |
|                 +-------------------------+                  |
+--------------------------------------------------------------+
```
W4 Victory
```
+--------------------------------------------------------------+
|                 +-------------------------+                  |
|                 |        VICTORY          |                  |
|                 |   Time 03:41  Deaths 1  |                  |
|                 |     [  Play Again  ]    |                  |
|                 +-------------------------+                  |
+--------------------------------------------------------------+
```

## 4. Type scale
Cinzel for AUGUR (name card 144 px over the aura image, boss bar 44 px, victory 72 px); Barlow Semi Condensed for the rest. h2 56 px bold (banners), h3 32 px (subtitle, phase label), body 28 px (objective), small 24 px (controls hint, timer). Line height 1.2. Max one line per text element except the controls card.

## 5. Color roles
Background/surface `#0B0F14` 80%; border none; text `#F2F5F7`; muted `#F2F5F7` at 60%; primary `#22D3EE`; accent (phase 2) `#FF5A36`; success `#7CF29A`; warning = danger; error = danger + label; focus ring n.a. Dark HUD only. Contrast checked in Phase 5 (status: Not run).
World palette: arena floor dark steel `#1A2129`; boss metal `#2B3440` with emissive cyan core (phase 1) / emissive orange-red (phase 2); telegraph decals danger at 70% alpha.

## 6. Spacing and grid
8 px unit; HUD margins 32 px from screen edges; boss bar 40 px from top. Responsive handled by virtual canvas scaling.

## 7. Icons and imagery
Hearts drawn as HUD shapes or a single small PNG atlas (power-of-two, <= 256 px). No logo needed in-world; itch cover image made from an in-game screenshot. All third-party imagery credited in README.

## 8. Motion
Durations: 300 ms flashes, 600 ms banner in/out, 3 s name card, ~6 s boss transform tween, 4 s collapse. Easing: ease-out for UI, ease-in-out for boss parts. Wow moment: the transform (F-07). Reduced motion: n.a. on platform; keep flashes single-pulse.

## 9. Voice and copy
Short, loud, imperative, English. Buttons: verb first ("Play Again"). Errors: what happened + what to do ("SHIELDED - charge all 3 pylons"). Respawn: "Back at checkpoint". Outside arena: "Return to the arena".

## 10. Demo conditions
Judges on desktop explorer at 1080p or higher, sound probably on. Owner's PC for recordings. Network: Decentraland streaming; assets kept small so the boss loads in seconds.

## 11. Component inventory
UI library: React-ECS only (also in ARCHITECTURE.md). Custom components in `src/ui.tsx`: `BossBar`, `Hearts`, `Objective`, `Timer`, `ChargeRing`, `NameCard`, `Banner`, `VictoryPanel`.

## 12. Do / Don't
- Do take colors and sizes only from the tokens above.
- Do pair every color signal with text or sound.
- Do keep the root UiEntity free of mouse handlers.
- Do keep HUD out of the top-left and the lower-left joystick area.
- Do show every state listed in Screen states.
- Don't add fonts beyond Cinzel and Barlow Semi Condensed, or any UI library. Size every text box for the fallback face (mobile ignores `fontSrc`).
- Don't put transient text over the reticle: messages sit in the band above it.
- Don't put more than one banner on screen at once.
- Don't block the center of the screen during attacks except the small charge ring.
- Don't use text smaller than 24 px virtual.
- Don't flash more than 3 times per second.

## 13. Design decisions log
| Date | Decision | Reason |
| --- | --- | --- |
| 2026-11-24 | Dark HUD, cyan phase 1 / red-orange phase 2 | Phase change must be visible at a glance |
| 2026-11-28 | HUD as two cards: boss card top centre (name, phase, HP, open-core count), player card bottom centre (heart icons, run clock); every card has a 3 px top edge in the phase colour | Owner: boss and player status needed clear homes; the top-right timer clashed with explorer buttons |
| 2026-11-28 | Cinzel for AUGUR, Barlow Semi Condensed for HUD text; key caps for controls and the E prompt | Owner asked for a distinct boss-name face; an augur is a Roman omen-reader, so inscription capitals; Barlow reads as industrial gauges and stays compact |
| 2026-11-24 | English UI copy | International jury |
| 2026-11-24 | Desktop primary, mobile best effort | Jury most likely on desktop; mobile hold-E unverified |
