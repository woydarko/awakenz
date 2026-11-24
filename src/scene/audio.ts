import { AudioSource, engine, Entity, Transform } from '@dcl/sdk/ecs'

export type Sfx = 'hit' | 'charge' | 'shield_break' | 'steam' | 'victory' | 'rumble'

// Filled in Task 12 when assets/audio/* lands; until then every call is a no-op.
const FILES: Partial<Record<Sfx, string>> = {}

let source: Entity | null = null

export function sfx(name: Sfx): void {
  const file = FILES[name]
  if (!file) return
  if (source === null) {
    source = engine.addEntity()
    Transform.create(source, { parent: engine.CameraEntity })
  }
  AudioSource.playSound(source, file) // verified in docs/spikes.md (e)
}
