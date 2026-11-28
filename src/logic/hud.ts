import type { FightState, HitCause, Phase } from './types.ts'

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
      return 'Get to its planted hand'
    case 'p2':
      return `Break the back vents  ${s.vents.filter((v) => v.broken).length}/2`
    case 'final':
      return 'Shoot the head core'
    default:
      return ''
  }
}

// What just cost the player a heart, shown with the red edge flash.
export function hitLabel(cause: HitCause): string {
  return {
    ring: 'Shockwave. Jump it',
    slam: 'Falling scrap. Keep moving',
    rain: 'Debris. Watch the circles',
    steam: 'Steam',
    jet: 'Steam jet',
    slap: 'Slap',
    arm: 'Arm sweep',
    floor: 'Live floor'
  }[cause]
}
