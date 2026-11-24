import { ReactEcsRenderer } from '@dcl/sdk/react-ecs'
import { initFight } from './systems/fight.ts'
import { Hud } from './ui.tsx'

export function main() {
  initFight()
  ReactEcsRenderer.setUiRenderer(Hud)
}
