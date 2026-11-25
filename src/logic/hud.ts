import type { FightState, Phase } from './types.ts'

// Title shown next to the boss HP in the HUD.
export function phaseLabel(phase: Phase): string {
  switch (phase) {
    case 'transform':
      return 'TRANSFORMING'
    case 'p2':
      return 'PHASE 2'
    case 'final':
      return 'FINAL BLOW'
    case 'collapse':
      return 'COLLAPSING'
    case 'victory':
      return 'DEFEATED'
    default:
      return 'PHASE 1'
  }
}

// Objective line under the boss bar (DESIGN_SYSTEM copy; plan Task 10 step 1).
export function objectiveText(s: FightState, inArena: boolean): string {
  const fighting = s.phase === 'p1' || s.phase === 'p2'
  if (fighting && !inArena) return 'Return to the arena'
  switch (s.phase) {
    case 'idle':
      return 'Enter the arena'
    case 'p1':
      if (s.shieldDownMs > 0) return 'SHIELD DOWN! Strike the core'
      return `Charge the pylons (${s.pylons.filter((p) => p.charged).length}/3)`
    case 'transform':
      return 'Climb!'
    case 'p2':
      return `Break the vents (${s.vents.filter((v) => v.broken).length}/2)`
    case 'final':
      return 'STRIKE THE CORE'
    default:
      return ''
  }
}
