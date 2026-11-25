import { ReactEcsRenderer } from '@dcl/sdk/react-ecs'
import { initFight } from './systems/fight.ts'
import { Hud } from './ui.tsx'
import { VIRTUAL } from './ui/tokens.ts'

export function main() {
  initFight()
  ReactEcsRenderer.setUiRenderer(Hud, VIRTUAL)
}
