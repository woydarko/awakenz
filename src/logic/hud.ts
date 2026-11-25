import type { FightState, Phase } from './types.ts'

// Player-facing copy (redesign brief section 5): short, concrete, no exclamation marks, no em dashes.
// Boss name: placeholder until the owner picks one (options in docs/hackathon/STATE.md).
export const BOSS_NAME = 'TITAN'
export const BOSS_TITLE = 'the Sleeping Core'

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
      if (s.shieldDownMs > 0) return 'Click the chest core before the shield returns'
      return `Charge the pylons  ${s.pylons.filter((p) => p.charged).length}/3`
    case 'transform':
      return 'Hold on'
    case 'p2':
      return `Break the back vents  ${s.vents.filter((v) => v.broken).length}/2`
    case 'final':
      return 'Click the head core'
    default:
      return ''
  }
}
