import type { Phase } from './types.ts'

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
