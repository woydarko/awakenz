// Temporary explorer spikes for plan Task 2. Deleted in Task 8.
import {
  engine,
  Transform,
  MeshRenderer,
  MeshCollider,
  Material,
  Tween,
  TweenSequence,
  TweenLoop,
  pointerEventsSystem,
  inputSystem,
  InputAction,
  AudioSource,
  Entity
} from '@dcl/sdk/ecs'
import { Vector3, Quaternion, Color4 } from '@dcl/sdk/math'
import { movePlayerTo } from '~system/RestrictedActions'

function box(pos: Vector3, scale: Vector3, color: Color4): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position: pos, scale })
  MeshRenderer.setBox(e)
  MeshCollider.setBox(e)
  Material.setPbrMaterial(e, { albedoColor: color })
  return e
}

export function runSpikes(): void {
  // (a) player position + grounded flag every 500 ms
  let t = 0
  engine.addSystem((dt) => {
    t += dt
    if (t < 0.5) return
    t = 0
    const p = Transform.getOrNull(engine.PlayerEntity)?.position
    if (p) console.log(`[SPIKE a] pos ${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)} grounded=${p.y < 0.4}`)
  })

  // (b1) platform moving +-3 m on x over 4 s, yoyo
  const mover = box(Vector3.create(16, 1, 16), Vector3.create(2, 0.2, 2), Color4.create(0, 0.8, 1, 1))
  Tween.setMove(mover, Vector3.create(13, 1, 16), Vector3.create(19, 1, 16), 4000)
  TweenSequence.create(mover, { sequence: [], loop: TweenLoop.TL_YOYO })

  // (b2) platform tilting 10 degrees, yoyo
  const tilter = box(Vector3.create(16, 1, 22), Vector3.create(2, 0.2, 2), Color4.create(1, 0.5, 0, 1))
  Tween.setRotate(tilter, Quaternion.fromEulerDegrees(0, 0, -10), Quaternion.fromEulerDegrees(0, 0, 10), 4000)
  TweenSequence.create(tilter, { sequence: [], loop: TweenLoop.TL_YOYO })

  // (c) click cube -> teleport player to (8,1,8)
  const tp = box(Vector3.create(22, 0.5, 16), Vector3.One(), Color4.create(0.6, 0, 1, 1))
  pointerEventsSystem.onPointerDown(
    { entity: tp, opts: { button: InputAction.IA_POINTER, hoverText: 'Teleport' } },
    () => {
      console.log('[SPIKE c] teleport click')
      movePlayerTo({ newRelativePosition: Vector3.create(8, 1, 8) })
    }
  )

  // (d) E held 2 s continuously
  let held = 0
  let fired = false
  engine.addSystem((dt) => {
    if (inputSystem.isPressed(InputAction.IA_PRIMARY)) {
      held += dt
      if (held >= 2 && !fired) {
        fired = true
        console.log('[SPIKE d] E held 2s')
      }
    } else {
      held = 0
      fired = false
    }
  })

  // (e) click cube -> test sound
  const snd = box(Vector3.create(22, 0.5, 20), Vector3.One(), Color4.create(1, 1, 0, 1))
  AudioSource.create(snd, { audioClipUrl: 'assets/audio/spike_beep.wav', playing: false, loop: false, volume: 1 })
  pointerEventsSystem.onPointerDown(
    { entity: snd, opts: { button: InputAction.IA_POINTER, hoverText: 'Play sound' } },
    () => {
      console.log('[SPIKE e] sound click')
      const a = AudioSource.getMutable(snd)
      a.playing = false
      a.playing = true
    }
  )

  console.log('[SPIKE] ready: blue=moving, orange=tilting, purple=teleport, yellow=sound, hold E 2s')
}
