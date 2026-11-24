import { BOSS_MAX_HP } from './logic/constants.ts'
import { runSpikes } from './spikes.ts'

const SPIKES = true

export function main() {
  console.log('Awakenz scene loaded, boss max hp', BOSS_MAX_HP)
  if (SPIKES) runSpikes()
}
