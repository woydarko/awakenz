import type { FightState, HitCause, Phase, Vec3 } from './types.ts'
import { FLOOR_GRACE_MS, PYLON_LAYOUTS, STEAM_ZONES, TRANSFORM_MS } from './constants.ts'
import { pickPylon } from './fight.ts'
import { inBox } from './hazards.ts'

// Player-facing copy (redesign brief section 5): short, concrete, no exclamation marks, no em dashes.
// Boss name chosen by the owner 2026-11-26.
export const BOSS_NAME = 'AUGUR'
export const BOSS_TITLE = 'the Engine That Waits'

// Title shown next to the boss HP in the HUD.
export function phaseLabel(phase: Phase): string {
  switch (phase) {
    case 'transform':
      return 'RISING'
    case 'p2':
      return 'PHASE 2'
    case 'final':
      return 'LAST STAND'
    case 'overload':
      return 'OVERLOAD'
    case 'collapse':
      return 'FALLING'
    case 'victory':
      return 'DOWN'
    default:
      return 'PHASE 1'
  }
}

// Objective line under the boss bar (DESIGN_SYSTEM copy; plan Task 10 step 1).
export function objectiveText(s: FightState, inArena: boolean): string {
  const fighting = s.phase === 'p1' || s.phase === 'p2'
  if (fighting && !inArena) return 'Get back in the arena'
  switch (s.phase) {
    case 'idle':
      return 'Walk through the gate'
    case 'p1':
      if (s.shieldDownMs > 0) return 'Shoot the chest core before the shield returns'
      return `Charge the pylons  ${s.pylons.filter((p) => p.charged).length}/3`
    case 'transform':
      return `Run to the glowing hand  Floor live in ${Math.ceil((TRANSFORM_MS - s.phaseMs + FLOOR_GRACE_MS) / 1000)}`
    case 'p2':
      if (s.floorLiveInMs > 0) return `Run to the glowing hand  Floor live in ${Math.ceil(s.floorLiveInMs / 1000)}`
      return `Break the back vents  ${s.vents.filter((v) => v.broken).length}/2`
    case 'final':
      return 'Shoot the head core while it is open'
    case 'overload':
      if (s.relayChargeMs > 0) return 'Hold still'
      return `Charge the glowing relay  ${s.relaysFired}/3`
    default:
      return ''
  }
}

// What just cost the player a heart, shown with the red edge flash.
export function hitLabel(cause: HitCause): string {
  return {
    ring: 'Shockwave. Jump it',
    smash: 'Smash. Keep moving',
    wall: 'Energy wall. Run to the cyan gap',
    slam: 'Falling scrap. Keep moving',
    rain: 'Debris. Watch the circles',
    steam: 'Steam',
    jet: 'Steam jet',
    slap: 'Slap',
    arm: 'Arm sweep',
    floor: 'Live floor',
    lance: 'Core lance. Keep moving'
  }[cause]
}

// The E prompt: shown while the player stands where holding E would do something and has not started yet.
export function chargePrompt(s: FightState, p: Vec3, inArena: boolean): string {
  if (s.phase === 'p1' && inArena && s.shieldDownMs <= 0) {
    const i = pickPylon(p, s.pylons, PYLON_LAYOUTS[s.pylonLayout])
    if (i !== null && s.pylons[i].charge === 0) return 'Hold E to charge the pylon'
  }
  if (s.phase === 'p2') {
    const i = s.vents.findIndex((v, k) => !v.broken && inBox(p, STEAM_ZONES[k]))
    if (i >= 0 && s.vents[i].progress === 0) return 'Hold E to break the vent'
  }
  return ''
}
